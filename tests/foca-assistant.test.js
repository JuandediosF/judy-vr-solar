const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const createFocaAssistant = require('../assets/js/foca-assistant.js');

class FakeElement {
    constructor(tagName) {
        this.tagName = tagName.toUpperCase();
        this.attributes = {};
        this.children = [];
        this.listeners = {};
        this.parentNode = null;
        this.style = { setProperty() {} };
        this.hidden = false;
        this._text = '';
        this.className = '';
        this.classList = {
            add: (value) => {
                this.className = (this.className + ' ' + value).trim();
            }
        };
    }

    set textContent(value) {
        this._text = value;
    }

    get textContent() {
        return this._text || this.children.map((child) => child.textContent).join('');
    }

    set innerHTML(value) {
        this._html = value;
    }

    get innerHTML() {
        return this._html || '';
    }

    setAttribute(name, value) {
        this.attributes[name] = String(value);
        if (name === 'class') {
            this.className = String(value);
        }
    }

    getAttribute(name) {
        return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null;
    }

    removeAttribute(name) {
        delete this.attributes[name];
    }

    appendChild(child) {
        child.parentNode = this;
        this.children.push(child);
        return child;
    }

    addEventListener(name, callback) {
        this.listeners[name] = this.listeners[name] || [];
        this.listeners[name].push(callback);
    }

    dispatch(name, event) {
        (this.listeners[name] || []).forEach((callback) => callback(Object.assign({
            target: this,
            key: '',
            clientX: 0,
            clientY: 0
        }, event || {})));
    }

    getBoundingClientRect() {
        return this.rect || { left: 40, top: 40, right: 140, bottom: 80, width: 100, height: 40 };
    }
}

function createHarness(reducedMotion = false) {
    const timers = new Map();
    let timerId = 0;
    const document = new FakeElement('document');
    document.body = new FakeElement('body');
    document.createElement = (tagName) => new FakeElement(tagName);
    document.querySelector = () => null;
    document.emit = (name, event) => {
        (document.listeners[name] || []).forEach((callback) => callback(event));
    };

    const window = new FakeElement('window');
    window.innerWidth = 900;
    window.innerHeight = 700;
    window.matchMedia = () => ({ matches: reducedMotion });
    window.setTimeout = (callback) => {
        const id = ++timerId;
        timers.set(id, callback);
        return id;
    };
    window.clearTimeout = (id) => timers.delete(id);
    window.runTimers = () => {
        const pending = Array.from(timers.values());
        timers.clear();
        pending.forEach((callback) => callback());
    };

    const assistant = createFocaAssistant(document, window);
    assistant.wakeButton.focus = () => {
        document.activeElement = assistant.wakeButton;
    };
    return { document, window, assistant };
}

function findByClass(root, className) {
    if (root.className.split(/\s+/).includes(className)) {
        return root;
    }
    for (const child of root.children) {
        const result = findByClass(child, className);
        if (result) {
            return result;
        }
    }
    return null;
}

test('renders an accessible, pointer-controlled assistant and starts speaking', () => {
    const { document, assistant, window } = createHarness();

    assert.equal(document.body.children[0], assistant.root);
    assert.equal(assistant.root.getAttribute('role'), 'complementary');
    assert.equal(assistant.root.getAttribute('aria-label'), 'Asistente mascota FocaAssistant');
    assert.equal(assistant.root.getAttribute('data-state'), 'speaking');
    assert.match(findByClass(assistant.root, 'foca-mascot').innerHTML, /<svg/);
    assert.equal(findByClass(assistant.root, 'foca-sleep').getAttribute('aria-label'), 'Dormir a FocaAssistant');
    assert.equal(findByClass(assistant.root, 'foca-minimize').getAttribute('aria-label'), 'Minimizar FocaAssistant');
    window.runTimers();
    assert.equal(assistant.root.getAttribute('data-state'), 'idle');

    const css = fs.readFileSync(path.join(__dirname, '../assets/css/styles.css'), 'utf8');
    assert.match(css, /\.foca-assistant\s*\{[^}]*pointer-events:\s*none/s);
    assert.match(css, /\.foca-panel\s*\{[^}]*pointer-events:\s*auto/s);
    assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test('keyboard focus outline has at least 3:1 contrast against assistant controls', () => {
    const css = fs.readFileSync(path.join(__dirname, '../assets/css/styles.css'), 'utf8');
    const match = css.match(/\.foca-controls button:focus-visible,\s*\.foca-close:focus-visible,\s*\.foca-wake:focus-visible\s*\{[^}]*outline:\s*3px solid #([0-9a-f]{6})/i);
    assert.ok(match, 'assistant controls must have a visible keyboard focus outline');

    const channels = match[1].match(/[0-9a-f]{2}/gi).map((channel) => parseInt(channel, 16) / 255);
    const linear = channels.map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
    const luminance = (0.2126 * linear[0]) + (0.7152 * linear[1]) + (0.0722 * linear[2]);
    assert.ok(1.05 / (luminance + 0.05) >= 3, 'focus outline must contrast with white assistant controls');
});

test('delegated tips include button context and progress from speaking to curious', () => {
    const { document, assistant, window } = createHarness();
    const button = new FakeElement('button');
    button.textContent = 'Guardar';
    button.setAttribute('data-foca-tip', 'Conserva los cambios de este formulario.');
    document.body.appendChild(button);

    document.emit('pointerover', { target: button });

    assert.equal(assistant.message.textContent, 'Botón: Guardar. Conserva los cambios de este formulario.');
    assert.equal(assistant.root.getAttribute('data-state'), 'speaking');
    window.runTimers();
    assert.equal(assistant.root.getAttribute('data-state'), 'curious');
});

test('delegated focus on a form field uses the nearest form tip', () => {
    const { document, assistant } = createHarness();
    const form = new FakeElement('form');
    form.setAttribute('data-foca-tip', 'Completa los datos requeridos antes de enviar.');
    document.body.appendChild(form);
    const group = new FakeElement('div');
    group.className = 'input-group';
    form.appendChild(group);
    const label = new FakeElement('label');
    label.textContent = 'Correo Electrónico';
    group.appendChild(label);
    const input = new FakeElement('input');
    input.setAttribute('name', 'correo');
    group.appendChild(input);

    document.emit('focusin', { target: input });
    assert.equal(assistant.message.textContent, 'Campo: Correo Electrónico. Completa los datos requeridos antes de enviar.');

    input.setAttribute('data-foca-tip', 'Escribe un correo válido.');
    input.setAttribute('placeholder', 'nombre@ejemplo.com');
    document.emit('focusin', { target: input });
    assert.equal(assistant.message.textContent, 'Campo: Correo Electrónico. Escribe un correo válido.');
});

test('close suppresses the current target until another tip is visited', () => {
    const { document, assistant } = createHarness();
    const first = new FakeElement('a');
    first.textContent = 'Inicio';
    first.setAttribute('data-foca-tip', 'Vuelve a la portada.');
    document.body.appendChild(first);
    const second = new FakeElement('a');
    second.textContent = 'Seguimiento';
    second.setAttribute('data-foca-tip', 'Consulta el avance.');
    document.body.appendChild(second);

    document.emit('pointerover', { target: first });
    findByClass(assistant.root, 'foca-close').dispatch('click');
    document.emit('pointerover', { target: first });
    assert.equal(assistant.panel.hidden, true);

    document.emit('pointerover', { target: second });
    assert.equal(assistant.panel.hidden, false);
    assert.equal(assistant.message.textContent, 'Enlace: Seguimiento. Consulta el avance.');
});

test('sleeping and minimizing both expose an accessible wake control', () => {
    const { assistant } = createHarness();
    const sleep = findByClass(assistant.root, 'foca-sleep');
    sleep.dispatch('click');
    assert.equal(assistant.panel.hidden, true);
    assert.equal(assistant.wakeButton.getAttribute('aria-label'), 'Despertar FocaAssistant');
    assistant.wakeButton.dispatch('click');
    assert.equal(assistant.panel.hidden, false);

    findByClass(assistant.root, 'foca-minimize').dispatch('click');
    assert.equal(assistant.panel.hidden, true);
    assert.equal(assistant.wakeButton.getAttribute('aria-label'), 'Mostrar FocaAssistant');
});

test('hiding a focused assistant control moves keyboard focus to the wake control', () => {
    for (const className of ['foca-close', 'foca-sleep', 'foca-minimize']) {
        const { document, assistant } = createHarness();
        const control = findByClass(assistant.root, className);
        document.activeElement = control;
        control.dispatch('click');
        assert.equal(document.activeElement, assistant.wakeButton, className);
    }
});

test('pointer movement swims at the opposite edge unless reduced motion is requested', () => {
    const moving = createHarness();
    moving.document.emit('pointermove', { clientX: 800, clientY: 400 });
    assert.equal(moving.assistant.root.getAttribute('data-state'), 'swimming');
    assert.equal(moving.assistant.root.getAttribute('data-dock'), 'left');

    const reduced = createHarness(true);
    reduced.document.emit('pointermove', { clientX: 800, clientY: 400 });
    assert.equal(reduced.assistant.root.getAttribute('data-state'), 'speaking');
    assert.equal(reduced.assistant.root.getAttribute('data-dock'), 'right');
});

test('all four CSS states and current-page tips remain documented and integrated', () => {
    const root = path.join(__dirname, '..');
    const css = fs.readFileSync(path.join(root, 'assets/css/styles.css'), 'utf8');
    const indexPage = fs.readFileSync(path.join(root, 'index.php'), 'utf8');
    const contactPage = fs.readFileSync(path.join(root, 'contacto.php'), 'utf8');
    const registrationPage = fs.readFileSync(path.join(root, 'registro.php'), 'utf8');
    const navigation = fs.readFileSync(path.join(root, 'navbar.php'), 'utf8');
    const tracking = fs.readFileSync(path.join(root, 'seguimiento.php'), 'utf8');
    const pages = ['index.php', 'acerca.php', 'avances.php', 'contacto.php', 'registro.php', 'seguimiento.php'];
    const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');

    for (const state of ['idle', 'speaking', 'swimming', 'curious']) {
        assert.match(css, new RegExp('\\.foca-assistant\\[data-state="' + state + '"\\]'));
    }
    assert.match(indexPage, /href="seguimiento\.php"[^>]*data-foca-tip=/s);
    assert.match(contactPage, /<form[^>]*data-foca-tip=/s);
    assert.match(contactPage, /<button[^>]*data-foca-tip=/s);
    assert.match(registrationPage, /<form[^>]*data-foca-tip=/s);
    assert.match(readme, /## FocaAssistant/);
    assert.match(readme, /assets\/js\/foca-assistant\.js/);
    assert.match(navigation, /href="avances\.php"[^>]*data-foca-tip=/);
    assert.match(tracking, /<h3 data-foca-tip=/);
    for (const page of pages) {
        const html = fs.readFileSync(path.join(root, page), 'utf8');
        assert.match(html, /<script src="assets\/js\/foca-assistant\.js" defer><\/script>/, page);
    }
});
