# Procedimientos de trabajo

Guía para agregar y publicar modelos en este repositorio. Los modelos se hacen con
[Inkworks](https://github.com/Moh4696/inkworks-skill): son páginas estáticas con
three.js incluido, sin compilación.

## Estructura

```
modelos-3d-electrical/
├── index.html                  catálogo (una tarjeta por modelo)
├── back.js                     enlace "← Todos los modelos" para las páginas de modelo
├── README.md
├── PROCEDIMIENTOS.md           este archivo
├── templates/
│   ├── mecanismo.js            esqueleto de un mecanismo Inkworks
│   └── tarjeta-modelo.html     bloque HTML de tarjeta para el catálogo
└── models/
    └── <nombre>/               proyecto Inkworks completo y autocontenido
        ├── index.html
        ├── css/ js/ vendor/ tools/
        └── js/mechanisms/<nombre>.js
```

Cada modelo lleva su propia copia de three.js y del kit. No hay rutas compartidas
entre modelos, solo el enlace `../../back.js`.

## 1. Crear el proyecto del modelo

Desde `C:\Users\jobs` (un nivel arriba del repo):

```bat
python .agents\skills\inkworks\scripts\new_project.py modelos-3d-electrical\models\<nombre> --name <nombre> --from starter
```

- `<nombre>` en minúsculas, sin espacios ni tildes (ej. `bomba-hidraulica`).
- `--from starter` crea el esqueleto mínimo. Usa `--from engine` o `--from pump` solo
  como referencia si quieres copiar su estructura.
- El script crea `models/<nombre>/`, copia el kit y deja los mecanismos de ejemplo en
  `js/mechanisms/examples/`.

## 2. Escribir el mecanismo

Edita `models/<nombre>/js/mechanisms/<nombre>.js`. Puedes partir de
`templates/mecanismo.js`.

Reglas de Inkworks:

1. **Una variable motriz.** Todo sale de `state.theta` (grados del ciclo). Nada de tiempo
   real dentro de `pose()`.
2. **Cinemática cerrada.** Posiciones y estados son funciones de `theta`. Si hay
   acumulación (presión, calor), va en `state.mech` y solo avanza cuando `theta` avanza.
3. **Fases honestas.** Los límites de fase son los de la física. Pueden moverse con
   `bounds(state)`.
4. **Interior visible.** Carcasas con `ghost()` o `M.glass`; nunca tapar la acción.
5. **Color = fase.** Usa los cuatro tonos de `HUES` (blue, ochre, red, grey) y mantenlos
   iguales en 3D, gráficas, leyendas y lecturas.
6. **Etiquetas sin choques.** De 8 a 14 partes etiquetadas, con `compactCallouts` para
   teléfonos.

Referencia completa de campos:
`C:\Users\jobs\.agents\skills\inkworks\references\mechanism-api.md`.

## 3. Enlazar la vuelta al catálogo

En `models/<nombre>/index.html`, antes de la línea de `main.js`, agrega:

```html
  <script src="../../back.js"></script>
  <script type="module" src="js/main.js"></script>
```

Opcional: cambia `<html lang="en">` por `<html lang="es">` y actualiza `<title>` y
`<meta name="description">`.

## 4. Agregar la tarjeta al catálogo

Abre `index.html` (raíz) y copia `templates/tarjeta-modelo.html` dentro de
`<div class="grid">`. Ajusta:

- número del modelo (`01`, `02`, ...);
- título y descripción;
- etiquetas (`220 V`, `2 polos`, etc.);
- enlaces al modelo y a su vista `figure`.

## 5. Probar en local

Desde `modelos-3d-electrical`:

```bat
python -m http.server 9082
```

Abrir:

- Catálogo: http://localhost:9082/
- Modelo: http://localhost:9082/models/<nombre>/
- Vista figure: http://localhost:9082/models/<nombre>/?layout=figure

Comprobar:

- [ ] Carga sin errores en la consola del navegador.
- [ ] El modelo anima, pausa, avanza fases, se arrastra y se gira.
- [ ] Los controles (slider, botones, capas) responden.
- [ ] El enlace "← Todos los modelos" vuelve al catálogo.
- [ ] Las capturas de ambos layouts se ven bien en pantalla ancha y en móvil.

## 6. Publicar

Desde `modelos-3d-electrical`:

```bat
git add -A
git commit -m "Add <nombre> model"
git push
```

GitHub Pages publica la rama `main`, carpeta raíz, en unos 30 a 60 segundos:

- Sitio: https://arguss-learn.github.io/modelos-3d-electrical/
- Modelo: https://arguss-learn.github.io/modelos-3d-electrical/models/<nombre>/

Si el navegador muestra la versión anterior, recargar con `Ctrl+F5` o agregar `?v=2`
a la URL.

## 7. Flujo rápido

```bat
python .agents\skills\inkworks\scripts\new_project.py modelos-3d-electrical\models\bomba --name bomba --from starter
:: editar models\bomba\js\mechanisms\bomba.js
:: agregar <script src="../../back.js"></script> en models\bomba\index.html
:: agregar tarjeta en index.html
cd modelos-3d-electrical
python -m http.server 9082
:: probar y luego
git add -A
git commit -m "Add bomba model"
git push
```

## Problemas comunes

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| La página queda en blanco | Error de sintaxis o API en el mecanismo | Revisar consola; el archivo debe ser ES module con `export default` y `build(kit, api)` |
| Falla solo en GitHub Pages | Ruta con mayúsculas incorrectas | Pages corre en Linux y distingue mayúsculas; revisar cada `href` y `import` |
| No aparece "← Todos los modelos" | Falta el `<script src="../../back.js">` | Agregarlo antes de `js/main.js` |
| No se ve el cambio publicado | Caché o despliegue en curso | Esperar un minuto y recargar con `Ctrl+F5` |
| Three.js no carga | Se movió `vendor/` o se rompió el importmap | Mantener la estructura del kit sin cambios |
| El modelo no cabe en pantalla | `view.box` o `radius` mal ajustados | Ajustar `view.box` al recorrido completo y `radius`, `radiusFigure`, `radiusCompact` |
