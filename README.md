# JuDy Simulator

Simulador de realidad virtual sobre la instalación correcta de paneles fotovoltaicos de acuerdo con las normas STPS.

## FocaAssistant

FocaAssistant se integra en las páginas principales de `JuDy_Simulator` con JavaScript, SVG y CSS, sin frameworks adicionales. El contenedor fijo usa `pointer-events: none`; únicamente la burbuja y sus botones reciben eventos. Los consejos se declaran en controles existentes mediante `data-foca-tip`, y el evento delegado añade contexto según el tipo de elemento y su etiqueta visible.

### Estados de la mascota

Los cuatro estados se exponen como `data-state` en `.foca-assistant`; sus animaciones están en `JuDy_Simulator/assets/css/styles.css`:

| Estado | Cuándo se activa | Representación |
| --- | --- | --- |
| `idle` | Después del saludo o cuando termina el movimiento | Respiración, parpadeo y aleteo suave. |
| `speaking` | Saludo inicial y al mostrar un consejo | Aleteo rápido mientras presenta el texto. |
| `swimming` | Movimiento del cursor cuando no hay un consejo activo y no se prefiere movimiento reducido | Desplazamiento e inclinación suaves; se mantiene en un borde periférico. |
| `curious` | Tras mostrar un consejo | Inclinación y aleta señalando hacia el elemento contextual. |

`prefers-reduced-motion: reduce` desactiva las animaciones y el seguimiento del cursor.

### Consejos integrados en controles reales

Algunos ejemplos presentes en las páginas:

- `JuDy_Simulator/index.php`: el enlace «Ver Módulos de Entrenamiento» orienta hacia Seguimiento.
- `JuDy_Simulator/contacto.php`: el formulario y el botón «Enviar Mensaje» explican qué datos se envían.
- `JuDy_Simulator/registro.php`: el formulario y «Solicitar Registro» explican los campos y el flujo de registro existente.
- `JuDy_Simulator/seguimiento.php`: «Cerrar Sesión» y la fase de Instalación describen la navegación y el contenido existente.
- `JuDy_Simulator/avances.php`: el enlace «Avances VR» describe esa sección.

### Ejemplos reutilizables para futuras pantallas

Estos fragmentos solo muestran dónde declarar el texto contextual. No añaden controles a las pantallas actuales ni implementan acciones, filtros o envíos; cada atributo debe acompañar un control real cuya funcionalidad ya esté conectada.

```html
<!-- Ejemplo para un botón Guardar real, con su acción ya implementada -->
<button type="submit" data-foca-tip="Guarda los cambios de este formulario.">Guardar</button>

<!-- Ejemplo para un control de filtro real, con opciones y filtrado ya implementados -->
<label for="filtro-fase">Filtrar por fase</label>
<select id="filtro-fase" name="fase" data-foca-tip="Elige una fase para acotar los resultados mostrados.">
    <!-- Las opciones corresponden a las fases disponibles en esa pantalla. -->
</select>

<!-- En JuDy_Simulator/registro.php, conserva el destino y método existentes -->
<form action="procesar_registro.php" method="POST" data-foca-tip="Completa los campos requeridos antes de enviar.">
    <!-- Campos y acción existentes -->
</form>
```

En las pantallas actuales no hay acciones Guardar ni filtros; por eso no se han inventado. Para probar el comportamiento interactivo:

```sh
node --check JuDy_Simulator/assets/js/foca-assistant.js
node --test tests/foca-assistant.test.js
```
