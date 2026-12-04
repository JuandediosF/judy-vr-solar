(function (global) {
    'use strict';

    /**
     * FocaAssistant: mascota interactiva con consejos delegados, voz (Web
     * Speech API), interacción directa (hover prolongado / clic) y arrastre.
     *
     * Notas de implementación:
     * - El contenedor `.foca-assistant` tiene pointer-events: none; solo el SVG
     *   y el panel aceptan eventos, así la foca no "huye" ni pierde el foco al
     *   pasar el cursor por encima.
     * - El cambio de globo va con debounce de 150ms para evitar parpadeos por
     *   pointerover/mouseover en cadena entre elementos hijos.
     * - La posición siempre se limita a window.innerWidth / innerHeight.
     * - Antes de hablar se llama speechSynthesis.cancel() para no acumular
     *   frases en cola.
     */
    function createFocaAssistant(doc, win) {
        var root = doc.createElement('div');
        root.className = 'foca-assistant';
        root.setAttribute('role', 'complementary');
        root.setAttribute('aria-label', 'Asistente mascota FocaAssistant');
        root.setAttribute('data-state', 'idle');
        root.setAttribute('data-dock', 'right');
        root.setAttribute('data-muted', 'false');

        var mascot = doc.createElement('div');
        mascot.className = 'foca-mascot';
        mascot.setAttribute('aria-hidden', 'true');
        mascot.innerHTML = '<svg class="foca-svg" viewBox="0 0 140 118" focusable="false" aria-hidden="true">' +
            '<ellipse class="foca-shadow" cx="73" cy="107" rx="43" ry="7"/>' +
            '<path class="foca-tail" d="M37 78 Q9 73 17 96 Q28 89 42 94"/>' +
            '<ellipse class="foca-body" cx="70" cy="73" rx="43" ry="34"/>' +
            '<path class="foca-fin foca-fin-left" d="M49 79 Q20 90 31 105 Q48 100 59 86"/>' +
            '<path class="foca-fin foca-fin-right" d="M91 80 Q118 90 108 105 Q91 100 81 86"/>' +
            '<ellipse class="foca-head" cx="72" cy="42" rx="35" ry="30"/>' +
            '<g class="foca-eyes"><circle cx="60" cy="40" r="3.5"/><circle cx="83" cy="40" r="3.5"/></g>' +
            '<path class="foca-blink" d="M53 39h14M76 39h14"/>' +
            '<ellipse class="foca-nose" cx="72" cy="51" rx="5" ry="3.5"/>' +
            '<path class="foca-smile" d="M72 54q-5 7-11 2m11-2q5 7 11 2"/>' +
            '<circle class="foca-cheek" cx="48" cy="51" r="4"/><circle class="foca-cheek" cx="96" cy="51" r="4"/>' +
            '</svg>';

        var panel = doc.createElement('section');
        panel.className = 'foca-panel';
        panel.setAttribute('aria-label', 'Consejo de FocaAssistant');

        var bubble = doc.createElement('div');
        bubble.className = 'foca-bubble';
        bubble.setAttribute('aria-live', 'polite');
        bubble.setAttribute('aria-atomic', 'true');

        var closeButton = makeButton(doc, 'Cerrar sugerencia', 'foca-close', '×');
        closeButton.setAttribute('aria-label', 'Cerrar sugerencia');
        var message = doc.createElement('p');
        message.className = 'foca-message';
        message.textContent = '¡Hola! Soy FocaAssistant. Pasa por un elemento con una sugerencia para conocer más.';
        bubble.appendChild(closeButton);
        bubble.appendChild(message);

        var controls = doc.createElement('div');
        controls.className = 'foca-controls';
        var muteButton = makeButton(doc, 'Silenciar voz de FocaAssistant', 'foca-mute', '🔊');
        muteButton.setAttribute('aria-label', 'Silenciar voz de FocaAssistant');
        var sleepButton = makeButton(doc, 'Dormir', 'foca-sleep', 'Dormir');
        sleepButton.setAttribute('aria-label', 'Dormir a FocaAssistant');
        var minimizeButton = makeButton(doc, 'Minimizar', 'foca-minimize', 'Minimizar');
        minimizeButton.setAttribute('aria-label', 'Minimizar FocaAssistant');
        controls.appendChild(muteButton);
        controls.appendChild(sleepButton);
        controls.appendChild(minimizeButton);
        panel.appendChild(bubble);
        panel.appendChild(controls);

        var wakeButton = makeButton(doc, 'Despertar foca', 'foca-wake', 'Despertar');
        wakeButton.setAttribute('aria-label', 'Despertar FocaAssistant');
        wakeButton.hidden = true;

        root.appendChild(mascot);
        root.appendChild(panel);
        root.appendChild(wakeButton);
        doc.body.appendChild(root);

        var reducedMotion = !!(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches);
        var activeElement = null;
        var dismissedElement = null;
        var mode = 'awake';
        var motionTimer = null;
        var speechTimer = null;
        var tipTimer = null;
        var hoverTimer = null;
        var happyTimer = null;
        var dragging = false;
        var dragOrigin = null;
        var hoveringMascot = false;

        var speechEnabled = true;
        var speechApi = win.speechSynthesis || win.webkitSpeechSynthesis || null;
        var greetingIndex = 0;
        var greetings = [
            '¡Hola! Acaricia a la foca o pasa el cursor por un elemento con consejo.',
            '¡Hola! Puedes arrastrarme a otra esquina o silenciar mi voz.',
            'Consejo rápido: revisa tu progreso VR antes de la evaluación final.'
        ];

        function setState(state) {
            root.setAttribute('data-state', state);
        }

        function cancelSpeech() {
            if (!speechApi || typeof speechApi.cancel !== 'function') {
                return;
            }
            try {
                speechApi.cancel();
            } catch (error) {
                /* Web Speech no disponible en este navegador: no interrumpir la UI. */
            }
        }

        function speak(text) {
            if (!speechEnabled || !speechApi || !text) {
                return;
            }
            var Utterance = win.SpeechSynthesisUtterance || win.webkitSpeechSynthesisUtterance;
            if (!Utterance) {
                return;
            }
            // Cortar siempre la frase anterior: evita colas de audio atascadas.
            cancelSpeech();
            try {
                var utterance = new Utterance(text);
                utterance.lang = 'es-MX';
                utterance.rate = 1;
                utterance.pitch = 1.05;
                speechApi.speak(utterance);
            } catch (error) {
                /* Si falla la síntesis, el globo de texto sigue funcionando. */
            }
        }

        function showWake(label, ariaLabel) {
            panel.hidden = true;
            wakeButton.hidden = false;
            wakeButton.textContent = label;
            wakeButton.setAttribute('aria-label', ariaLabel);
            if (isWithin(panel, doc.activeElement) && wakeButton.focus) {
                wakeButton.focus();
            }
        }

        function showPanel() {
            panel.hidden = false;
            wakeButton.hidden = true;
            mode = 'awake';
        }

        function targetDescription(element) {
            var tag = element.tagName ? element.tagName.toLowerCase() : '';
            var isField = tag === 'input' || tag === 'textarea' || tag === 'select';
            var text = element.getAttribute('aria-label') ||
                (isField ? element.getAttribute('placeholder') : element.textContent) ||
                element.getAttribute('name') || '';
            text = text.replace(/\s+/g, ' ').trim();

            if (isField) {
                var label = element.id ? doc.querySelector('label[for="' + element.id + '"]') : null;
                var group = element.parentNode;
                while (!label && group && group !== doc.body) {
                    var children = group.children || [];
                    for (var index = 0; index < children.length; index += 1) {
                        if (children[index].tagName && children[index].tagName.toLowerCase() === 'label') {
                            label = children[index];
                            break;
                        }
                    }
                    if (label || (group.className && group.className.split(/\s+/).includes('input-group'))) {
                        break;
                    }
                    group = group.parentNode;
                }
                if (label && label.textContent.trim()) {
                    text = label.textContent.replace(/\s+/g, ' ').trim();
                }
            }

            if (tag === 'form') {
                return 'Formulario';
            }
            if (tag === 'button' || element.getAttribute('role') === 'button') {
                return text ? 'Botón: ' + text : 'Botón';
            }
            if (tag === 'a') {
                return text ? 'Enlace: ' + text : 'Enlace';
            }
            if (tag === 'input' || tag === 'textarea' || tag === 'select') {
                return text ? 'Campo: ' + text : 'Campo de formulario';
            }
            return text || 'Elemento';
        }

        function findTipElement(target) {
            if (!target) {
                return null;
            }
            if (typeof target.closest === 'function') {
                var closest = target.closest('[data-foca-tip]');
                if (closest && closest.getAttribute) {
                    var tipText = (closest.getAttribute('data-foca-tip') || '').trim();
                    if (tipText) {
                        return { element: closest, tip: tipText };
                    }
                }
                return null;
            }
            var current = target;
            while (current && current !== doc.body) {
                var tip = current.getAttribute && current.getAttribute('data-foca-tip');
                if (tip && tip.trim()) {
                    return { element: current, tip: tip.trim() };
                }
                current = current.parentNode;
            }
            return null;
        }

        function isWithin(element, target) {
            var current = target;
            while (current) {
                if (current === element) {
                    return true;
                }
                current = current.parentNode;
            }
            return false;
        }

        function positionPanel(element) {
            if (!element || !element.getBoundingClientRect) {
                panel.style.left = '';
                panel.style.top = '';
                panel.style.right = '';
                panel.style.bottom = '';
                return;
            }

            var targetRect = element.getBoundingClientRect();
            var panelRect = panel.getBoundingClientRect();
            var panelWidth = panelRect.width || 280;
            var panelHeight = panelRect.height || 120;
            var targetX = targetRect.left + (targetRect.width / 2);
            var dockLeft = root.getAttribute('data-dock') === 'left';
            var mascotX = dockLeft ? 74 : win.innerWidth - 74;
            var mascotY = win.innerHeight - 70;
            var left = targetRect.left + (targetRect.width / 2) - (panelWidth / 2);
            var top = targetRect.top - panelHeight - 12;

            root.setAttribute('data-look', targetX < mascotX ? 'left' : 'right');
            root.style.setProperty('--gaze-x', Math.max(-3, Math.min(3, (targetX - mascotX) * 0.015)) + 'px');
            root.style.setProperty('--gaze-y', Math.max(-2, Math.min(2, ((targetRect.top + targetRect.height / 2) - mascotY) * 0.015)) + 'px');

            if (top < 8) {
                top = targetRect.bottom + 12;
            }
            left = Math.max(8, Math.min(left, win.innerWidth - panelWidth - 8));
            top = Math.max(8, Math.min(top, win.innerHeight - panelHeight - 8));

            panel.style.left = Math.round(left) + 'px';
            panel.style.top = Math.round(top) + 'px';
            panel.style.right = 'auto';
            panel.style.bottom = 'auto';
        }

        function clearTipTimers() {
            if (tipTimer) {
                win.clearTimeout(tipTimer);
                tipTimer = null;
            }
            if (hoverTimer) {
                win.clearTimeout(hoverTimer);
                hoverTimer = null;
            }
        }

        function resetMessageState() {
            clearTipTimers();
            if (speechTimer) {
                win.clearTimeout(speechTimer);
                speechTimer = null;
            }
            if (happyTimer) {
                win.clearTimeout(happyTimer);
                happyTimer = null;
            }
            activeElement = null;
            root.removeAttribute('data-look');
            message.textContent = '';
            setState('idle');
        }

        function displayTip(target) {
            var match = findTipElement(target);
            if (!match) {
                if (dismissedElement && !isWithin(dismissedElement, target)) {
                    dismissedElement = null;
                }
                return;
            }
            if (dismissedElement && dismissedElement !== match.element) {
                dismissedElement = null;
            }
            if (dismissedElement === match.element || mode !== 'awake' || dragging) {
                return;
            }

            // Limpiar el mensaje/temporizadores anteriores antes de mostrar el nuevo.
            resetMessageState();
            activeElement = match.element;
            var text = targetDescription(target) + '. ' + match.tip;
            message.textContent = text;
            showPanel();
            positionPanel(match.element);
            setState('speaking');
            speak(text);
            speechTimer = win.setTimeout(function () {
                if (activeElement === match.element && mode === 'awake' && !dragging) {
                    setState('curious');
                }
            }, 900);
        }

        // Debounce de 150ms: evita que un mouseover/mouseout en cadena entre
        // elementos hijos cambie o cierre el globo varias veces seguidas.
        function scheduleTip(target) {
            clearTipTimers();
            var tipTarget = target;
            tipTimer = win.setTimeout(function () {
                tipTimer = null;
                displayTip(tipTarget);
            }, 150);
        }

        function greet() {
            resetMessageState();
            var text = greetings[greetingIndex % greetings.length];
            greetingIndex += 1;
            message.textContent = text;
            showPanel();
            positionPanel(null);
            setState('happy');
            speak(text);
            happyTimer = win.setTimeout(function () {
                if (mode === 'awake' && !dragging && !hoveringMascot) {
                    setState('idle');
                }
            }, 1400);
        }

        function closeSuggestion() {
            dismissedElement = activeElement;
            resetMessageState();
            cancelSpeech();
            showWake('Abrir asistente', 'Abrir FocaAssistant');
            setState('idle');
        }

        closeButton.addEventListener('click', closeSuggestion);
        minimizeButton.addEventListener('click', function () {
            resetMessageState();
            cancelSpeech();
            activeElement = null;
            mode = 'minimized';
            showWake('Mostrar foca', 'Mostrar FocaAssistant');
            setState('idle');
        });
        sleepButton.addEventListener('click', function () {
            resetMessageState();
            cancelSpeech();
            activeElement = null;
            mode = 'sleeping';
            showWake('Despertar', 'Despertar FocaAssistant');
            setState('idle');
        });
        wakeButton.addEventListener('click', function () {
            showPanel();
            message.textContent = '¡Aquí estoy! Pasa por un elemento con una sugerencia o acaricia a la foca.';
            setState('idle');
            speak(message.textContent);
        });
        muteButton.addEventListener('click', function () {
            speechEnabled = !speechEnabled;
            muteButton.textContent = speechEnabled ? '🔊' : '🔇';
            muteButton.setAttribute(
                'aria-label',
                speechEnabled ? 'Silenciar voz de FocaAssistant' : 'Activar voz de FocaAssistant'
            );
            root.setAttribute('data-muted', speechEnabled ? 'false' : 'true');
            if (!speechEnabled) {
                cancelSpeech();
            }
        });

        doc.addEventListener('pointerover', function (event) {
            if (!isWithin(mascot, event.target)) {
                scheduleTip(event.target);
            }
        });
        doc.addEventListener('focusin', function (event) {
            scheduleTip(event.target);
        });
        doc.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && !panel.hidden) {
                closeSuggestion();
            }
        });

        function endDrag() {
            if (!dragging) {
                return;
            }
            dragging = false;
            dragOrigin = null;
            root.removeAttribute('data-dragging');
        }

        function startDrag(event) {
            if (mode !== 'awake') {
                return;
            }
            var rect = root.getBoundingClientRect ? root.getBoundingClientRect() : null;
            dragging = true;
            dragOrigin = {
                x: event.clientX || 0,
                y: event.clientY || 0,
                left: rect ? rect.left : 0,
                top: rect ? rect.top : 0,
                width: rect ? rect.width : 116,
                height: rect ? rect.height : 118
            };
            root.setAttribute('data-dragging', 'true');
            clearTipTimers();
        }

        mascot.addEventListener('pointerenter', function () {
            hoveringMascot = true;
            if (reducedMotion) {
                return;
            }
            if (hoverTimer) {
                win.clearTimeout(hoverTimer);
            }
            hoverTimer = win.setTimeout(function () {
                hoverTimer = null;
                if (hoveringMascot && !dragging) {
                    greet();
                }
            }, 600);
        });
        mascot.addEventListener('pointerleave', function () {
            hoveringMascot = false;
            if (hoverTimer) {
                win.clearTimeout(hoverTimer);
                hoverTimer = null;
            }
        });
        mascot.addEventListener('click', function () {
            if (!dragging) {
                greet();
            }
        });
        mascot.addEventListener('pointerdown', startDrag);
        doc.addEventListener('pointerup', endDrag);
        doc.addEventListener('pointercancel', endDrag);

        doc.addEventListener('pointermove', function (event) {
            if (dragging && dragOrigin) {
                var dragLeft = dragOrigin.left + ((event.clientX || 0) - dragOrigin.x);
                var dragTop = dragOrigin.top + ((event.clientY || 0) - dragOrigin.y);
                // La foca nunca sale del viewport, incluso al arrastrarla.
                dragLeft = Math.max(0, Math.min(dragLeft, win.innerWidth - dragOrigin.width));
                dragTop = Math.max(0, Math.min(dragTop, win.innerHeight - dragOrigin.height));
                root.style.left = Math.round(dragLeft) + 'px';
                root.style.top = Math.round(dragTop) + 'px';
                root.style.right = 'auto';
                root.style.bottom = 'auto';
                return;
            }

            if (reducedMotion || isWithin(mascot, event.target)) {
                return;
            }

            // El mousedock ya no se invierte: la foca no huye del cursor.
            var rect = mascot.getBoundingClientRect ? mascot.getBoundingClientRect() : {
                left: win.innerWidth - 132,
                top: win.innerHeight - 126,
                width: 116,
                height: 108
            };
            var minX = 8 - rect.left;
            var maxX = (win.innerWidth - 8) - (rect.left + rect.width);
            var minY = 8 - rect.top;
            var maxY = (win.innerHeight - 8) - (rect.top + rect.height);
            var desiredX = ((event.clientX || 0) - win.innerWidth / 2) * 0.015;
            var desiredY = ((event.clientY || 0) - win.innerHeight / 2) * 0.01;
            var x = Math.round(Math.max(-8, Math.min(8, Math.max(minX, Math.min(maxX, desiredX)))));
            var y = Math.round(Math.max(-5, Math.min(5, Math.max(minY, Math.min(maxY, desiredY)))));

            root.style.setProperty('--move-x', x + 'px');
            root.style.setProperty('--move-y', y + 'px');
            root.style.setProperty('--gaze-x', Math.max(-3, Math.min(3, Math.round(x / 2))) + 'px');
            root.style.setProperty('--gaze-y', Math.max(-2, Math.min(2, Math.round(y / 2))) + 'px');

            if (mode === 'awake' && !activeElement && !hoveringMascot) {
                setState('swimming');
                if (motionTimer) {
                    win.clearTimeout(motionTimer);
                }
                motionTimer = win.setTimeout(function () {
                    if (!hoveringMascot && !dragging) {
                        setState('idle');
                    }
                }, 700);
            }
        });

        win.addEventListener('resize', function () {
            if (activeElement) {
                positionPanel(activeElement);
            }
            if (dragging) {
                endDrag();
            }
        });
        win.addEventListener('scroll', function () {
            if (activeElement) {
                positionPanel(activeElement);
            }
        }, true);

        setState('speaking');
        speechTimer = win.setTimeout(function () {
            if (!activeElement && mode === 'awake') {
                setState('idle');
            }
        }, 1200);

        return {
            root: root,
            panel: panel,
            message: message,
            wakeButton: wakeButton,
            muteButton: muteButton,
            mascot: mascot
        };
    }

    function makeButton(doc, text, className, content) {
        var button = doc.createElement('button');
        button.type = 'button';
        button.className = className;
        button.textContent = content;
        button.setAttribute('aria-label', text);
        return button;
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = createFocaAssistant;
    }
    if (global.document && global.document.body) {
        createFocaAssistant(global.document, global);
    }
}(typeof window !== 'undefined' ? window : globalThis));
