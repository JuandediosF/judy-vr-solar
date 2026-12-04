(function () {
    'use strict';

    document.querySelectorAll('.foca-assistant').forEach(function (assistant) {
        assistant.addEventListener('click', function () {
            assistant.classList.toggle('is-active');
        });

        assistant.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.key === ' ') {
                assistant.classList.add('is-active');
            }
            if (event.key === 'Escape') {
                assistant.classList.remove('is-active');
            }
        });

        assistant.addEventListener('blur', function () {
            assistant.classList.remove('is-active');
        });
    });

    document.addEventListener('click', function (event) {
        document.querySelectorAll('.foca-assistant.is-active').forEach(function (assistant) {
            if (!assistant.contains(event.target)) {
                assistant.classList.remove('is-active');
            }
        });
    });
}());
