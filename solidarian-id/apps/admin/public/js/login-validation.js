(function () {
  'use strict';

  const PATTERNS = {
    email: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
  };

  const ERROR_MESSAGES = {
    email: {
      required: 'El correo electrónico es obligatorio',
      invalid:
        'Introduce un correo electrónico válido (ej: usuario@dominio.com)',
    },
    password: {
      required: 'La contraseña es obligatoria',
    },
  };

  function validateEmail(value) {
    const messages = ERROR_MESSAGES.email;
    const trimmedValue = value.trim();

    if (!trimmedValue) {
      return { isValid: false, message: messages.required };
    }

    if (!PATTERNS.email.test(trimmedValue)) {
      return { isValid: false, message: messages.invalid };
    }

    return { isValid: true, message: '' };
  }

  function validatePassword(value) {
    const messages = ERROR_MESSAGES.password;

    if (!value) {
      return { isValid: false, message: messages.required };
    }

    return { isValid: true, message: '' };
  }

  function validateField(input) {
    const fieldName = input.name;
    const value = input.value;

    switch (fieldName) {
      case 'email':
        return validateEmail(value);

      case 'password':
        return validatePassword(value);

      default:
        if (!value.trim()) {
          return { isValid: false, message: 'Este campo es obligatorio' };
        }
        return { isValid: true, message: '' };
    }
  }

  function showError(input, message) {
    const formGroup = input.closest('.form-group');
    const errorElement = formGroup?.querySelector('.form-error');
    const iconStatus = formGroup?.querySelector('.input-icon-status');

    input.setAttribute('aria-invalid', 'true');

    input.classList.add('form-input-error');
    input.classList.remove('form-input-success');

    if (errorElement) {
      errorElement.textContent = message;
      errorElement.classList.remove('hidden');
      errorElement.classList.add('form-error-visible');
    }

    if (iconStatus) {
      iconStatus.classList.remove('hidden', 'icon-[lucide--check-circle]');
      iconStatus.classList.add('icon-[lucide--alert-circle]');
      iconStatus.style.color = 'var(--color-dark-wine-600)';
      iconStatus.setAttribute('aria-hidden', 'false');
      iconStatus.setAttribute('aria-label', 'Error en el campo');
    }
  }

  function showSuccess(input) {
    const formGroup = input.closest('.form-group');
    const errorElement = formGroup?.querySelector('.form-error');
    const iconStatus = formGroup?.querySelector('.input-icon-status');

    input.setAttribute('aria-invalid', 'false');

    input.classList.add('form-input-success');
    input.classList.remove('form-input-error');

    if (errorElement) {
      errorElement.textContent = '';
      errorElement.classList.add('hidden');
      errorElement.classList.remove('form-error-visible');
    }

    if (iconStatus) {
      iconStatus.classList.remove('hidden', 'icon-[lucide--alert-circle]');
      iconStatus.classList.add('icon-[lucide--check-circle]');
      iconStatus.style.color = 'var(--color-sage-green-600)';
      iconStatus.setAttribute('aria-hidden', 'false');
      iconStatus.setAttribute('aria-label', 'Campo válido');
    }
  }

  function clearValidation(input) {
    const formGroup = input.closest('.form-group');
    const errorElement = formGroup?.querySelector('.form-error');
    const iconStatus = formGroup?.querySelector('.input-icon-status');

    input.removeAttribute('aria-invalid');

    input.classList.remove('form-input-error', 'form-input-success');

    if (errorElement) {
      errorElement.textContent = '';
      errorElement.classList.add('hidden');
      errorElement.classList.remove('form-error-visible');
    }

    if (iconStatus) {
      iconStatus.classList.add('hidden');
      iconStatus.classList.remove(
        'icon-[lucide--alert-circle]',
        'icon-[lucide--check-circle]',
      );
      iconStatus.style.color = '';
      iconStatus.setAttribute('aria-hidden', 'true');
    }
  }

  function validateAndUpdateUI(input) {
    const result = validateField(input);

    if (result.isValid) {
      showSuccess(input);
    } else {
      showError(input, result.message);
    }

    return result.isValid;
  }

  function initFormValidation() {
    const form = document.getElementById('login-form');
    if (!form) return;

    const inputs = form.querySelectorAll('input[required]');

    inputs.forEach((input) => {
      input.addEventListener('blur', function () {
        if (this.value.trim()) {
          validateAndUpdateUI(this);
        }
      });

      input.addEventListener('input', function () {
        clearValidation(this);
      });
    });

    form.addEventListener('submit', function (event) {
      let isFormValid = true;
      let firstInvalidInput = null;

      inputs.forEach((input) => {
        const isValid = validateAndUpdateUI(input);
        if (!isValid) {
          isFormValid = false;
          if (!firstInvalidInput) {
            firstInvalidInput = input;
          }
        }
      });

      if (!isFormValid) {
        event.preventDefault();

        announceError(
          'Por favor, corrige los errores en el formulario antes de continuar.',
        );

        if (firstInvalidInput) {
          firstInvalidInput.focus();
        }
      }
    });
  }

  function announceError(message) {
    const announcer = document.getElementById('form-announcer');
    if (announcer) {
      announcer.textContent = '';
      setTimeout(() => {
        announcer.textContent = message;
      }, 100);
    }
  }

  function initPasswordToggle() {
    const toggleButtons = document.querySelectorAll('.password-toggle');

    toggleButtons.forEach((button) => {
      button.addEventListener('click', function () {
        const inputId = this.getAttribute('aria-controls');
        const input = document.getElementById(inputId);
        const icon = this.querySelector('span[class*="icon-"]');

        if (input) {
          const isPassword = input.type === 'password';
          input.type = isPassword ? 'text' : 'password';

          this.setAttribute('aria-pressed', isPassword ? 'true' : 'false');
          this.setAttribute(
            'aria-label',
            isPassword ? 'Ocultar contraseña' : 'Mostrar contraseña',
          );

          if (icon) {
            icon.className = isPassword
              ? 'icon-[lucide--eye-off]'
              : 'icon-[lucide--eye]';
          }
        }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initFormValidation();
    initPasswordToggle();
  });
})();
