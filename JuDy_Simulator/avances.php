<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Avances VR - JuDy Simulator</title>
    <link rel="stylesheet" href="assets/css/styles.css">
    <script src="assets/js/foca-assistant.js" defer></script>
</head>
<body>

    <nav class="navbar">
        <div class="navinicio">
            <a href="index.php" class="logo-container">
                <picture>
                    <source srcset="assets/img/logo_oscuro.jpg" media="(prefers-color-scheme: dark)">
                    <img src="assets/img/logo_blanco.jpg" alt="Logo JuDy Simulator" class="nav-logo">
                </picture>
                <div class="navtitulo">Ju<span class="navtitulo1">Dy</span> Simulator</div>
            </a>
        </div>

        <ul class="navlinks">
            <li><a href="index.php">Inicio</a></li>
            <li><a href="seguimiento.php">Seguimiento</a></li>
            <li><a href="avances.php">Avances VR</a></li>
            <li><a href="acerca.php">Acerca de</a></li>
            <li><a href="contacto.php">¡Contáctanos!</a></li>
        </ul>

        <div class="navacciones">
            <a href="/downloads/mi-app-foca.apk" download="AsistenteFoca.apk" class="btn-descarga foca-assistant" data-foca-tip="Haz clic aquí para descargar e instalar esta aplicación en tu teléfono Android">Descargar app</a>
            <a href="login.php" class="btn-registro">Iniciar sesión</a>
        </div>
    </nav>

    <section class="hero-container" style="align-items: flex-start; padding-top: 60px;">
        <div class="hero-content" style="max-width: 1000px; text-align: left;">
            <h1 style="font-size: 40px; margin-bottom: 20px;">Avances <span class="texto-naranja">VR</span></h1>
            <p style="font-size: 20px;">Explora el progreso de nuestros módulos de Realidad Virtual para Meta Quest. Aquí se visualizarán los modelos 3D y las mecánicas de interacción utilizadas para simular la instalación y mantenimiento de celdas fotovoltaicas.</p>

            <div style="background: var(--fondo-tarjeta); border: 1px solid var(--borde-color); border-radius: 12px; padding: 60px 20px; text-align: center; margin-top: 40px;">
                <p style="color: var(--letras-secundarias); font-size: 18px;">[ Espacio reservado para galería de imágenes o videos del entorno Unity ]</p>
            </div>
        </div>
    </section>

</body>
</html>