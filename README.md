# Modelos 3D de máquinas

Modelos 3D interactivos que explican cómo funcionan máquinas y mecanismos. Hechos con
[Inkworks](https://github.com/Moh4696/inkworks-skill) y three.js. Sitio estático, sin build.

**Sitio publicado:** https://arguss-learn.github.io/modelos-3d-electrical/

## Modelos

| # | Modelo | Carpeta | Qué muestra |
| --- | --- | --- | --- |
| 01 | Motor de inducción trifásico 220 V, 2 polos, 50/60 Hz | `models/motor-trifasico/` | Campo giratorio, rotor de jaula con 3% de deslizamiento |
| 02 | Motor BLDC de bicicleta eléctrica 48 V, 500 W | `models/motor-bldc-bicicleta/` | Conmutación de 6 pasos, sensores Hall, campana con imanes, controlador y llanta en fantasma |
| 03 | Motor monofásico 120 V, 50 Hz, 2 polos, con condensador permanente | `models/motor-monofasico/` | Bobina principal y auxiliar desfasadas 90°, campo giratorio elíptico, rotor de jaula con deslizamiento según la tensión |
| 04 | Motor monofásico 120 V, 50 Hz, 2 polos, con condensador de arranque e interruptor centrífugo | `models/motor-monofasico-arranque/` | Marcha estable: interruptor abierto, solo principal, campo pulsante descompuesto en directo e inverso, contrapesos, rotor con deslizamiento según la tensión |
| 05 | Relé SPST de 14 V DC | `models/rele-14v-dc/` | Bobina, núcleo, armadura, resorte, contacto 30–87, diodo de protección y lámpara de carga |
| 06 | Motor de paso bipolar de 2 fases, 1.8° por paso | `models/motor-paso/` | Estator de 8 polos, rotor dentado de 50 dientes con imán, bobinas A y B, secuencia A+ B+ A− B− y frecuencia de pasos |
| 07 | Motor lineal síncrono trifásico 220 V, 50 Hz | `models/motor-lineal/` | Riel de imanes N/S alternados con paso polar de 30 mm, carro con bobinas A, B y C, campo viajero, frecuencia 10–60 Hz y retorno con secuencia invertida |
| 08 | Generador de CC de 4 polos, excitación independiente, 220 V, 1500 rpm, 10 A | `models/generador-cc/` | Estator de 4 polos N/S con bobinas de campo, inducido de tambor, conmutador de 12 delgas, escobillas + y −, polea con correa y motor primo, carga resistiva variable y gráfica V–I |
| 09 | Electroválvula 2/2 NC de acción directa, 24 V DC, agua hasta 8 bar | `models/electrovalvula/` | Cuerpo de latón en corte, bobina, núcleo fijo, vástago con junta, resorte de retorno, asiento de 4 mm, manómetro de entrada, chorro de agua y gráfica Q–P |
| 10 | Electroimán / solenoide de herradura 24 V DC, armadura guiada, carga hasta 5 kg | `models/electroiman/` | Núcleo laminado en U, dos bobinas de excitación, armadura móvil, entrehierro, gancho con pesas, fuente 0–24 V DC, líneas de campo y gráfica fuerza–entrehierro |
| 11 | Transformador monofásico 230/12 V, 50 Hz, núcleo laminado | `models/transformador/` | Núcleo cerrado laminado, devanado primario de 460 espiras, secundario de 12–48 espiras, flujo alterno con flechas que invierten su sentido, lámpara de carga y gráfica flujo–ángulo |
| 12 | Autotransformador regulador 0–230 V, 50 Hz, toma móvil | `models/autotransformador/` | Núcleo toroidal con bobina única de 400 espiras, escobilla con brazo giratorio sobre 270°, terminales común y de línea, red 0–240 V, lámpara de 240 Ω, flujo alterno y gráfica tensión de salida–toma |
| 13 | Interruptor automático termomagnético 230 V, 16 A, curva C, riel DIN | `models/interruptor-automatico/` | Carcasa modular translúcida, manecilla, contactos fijo y móvil, resorte de apertura, pestillo, bimetal térmico, electroimán de disparo, cámara apagachispas, arco eléctrico, carga resistiva y gráfica tiempo–corriente |
| 14 | Cuchilla eléctrica de palanca 1P, 230 V, 63 A, sobre tablero de madera | `models/cuchilla-electrica/` | Base de porcelana, cuchilla de cobre, contacto de horquilla, bisagra, palanca roja, tornillos de fijación, bornes de línea y carga, fuente alterna, carga resistiva con lámpara, arco breve al abrir bajo carga y gráfica corriente–ciclo |
| 15 | Caja de engranajes / reductor de 2 etapas, 12:1, motor 230 V~ 1500 rpm → 125 rpm | `models/caja-reductor/` | Motor eléctrico, piñón de entrada de 18 dientes, rueda intermedia de 54, piñón intermedio de 16, rueda de salida de 64, ejes con cojinetes, carcasa con tapa translúcida, tambor con cable y peso, gráfica de par por eje y control de par de carga |
| 16 | Voltímetro analógico de continua 0–300 V, escalas 50/170/300 V, con modo lectura | `models/voltimetro-analogico/` | Bobina móvil, imán permanente, resorte espiral, resistencias multiplicadoras de 998 kΩ / 3,398 MΩ / 5,998 MΩ, fuente 0–300 V DC, selector de alcance, espejo, bornes, cables, sobreescala y práctica de lectura |

## Estructura

```
.
├── index.html                  catálogo de modelos
├── back.js                     enlace "Todos los modelos" dentro de cada modelo
├── .nojekyll                   GitHub Pages sirve los archivos tal cual
└── models/
    └── motor-trifasico/        modelo autocontenido (html, css, js, three.js)
        └── js/mechanisms/motor.js
```

Cada carpeta en `models/` es un proyecto Inkworks completo. Incluye su propia copia de
three.js y del kit, así que funciona sola y no depende de rutas compartidas.

## Agregar un modelo

Procedimiento detallado y plantillas: [PROCEDIMIENTOS.md](PROCEDIMIENTOS.md) y carpeta `templates/`.

Resumen:

1. Crear el proyecto con el scaffold de Inkworks:

   ```bash
   python <ruta-a-inkworks>/scripts/new_project.py models/<nombre> --name <nombre> --from starter
   ```

2. Escribir la cinemática y las piezas en `models/<nombre>/js/mechanisms/<nombre>.js`.

3. Agregar `<script src="../../back.js"></script>` en `models/<nombre>/index.html`,
   antes de `js/main.js`.

4. Agregar una tarjeta al catálogo en `index.html`.

5. Probar en local:

   ```bash
   python models/<nombre>/serve.py 9081
   ```

   Abrir http://localhost:9081/

6. Commit y push a `main`. GitHub Pages publica el cambio.

## Publicación

GitHub Pages sirve la rama `main`, carpeta raíz. No hay paso de compilación.
Las rutas son relativas y distinguen mayúsculas de minúsculas.
