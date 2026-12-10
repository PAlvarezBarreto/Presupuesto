# Mi presupuesto

App personal de presupuesto mensual en soles, pensada para ingresos variables como las propinas.
Funciona en el celular, se puede instalar en la pantalla de inicio y abre sin internet.

## Qué hace

- Reparte cada ingreso entre categorías según porcentajes (cada ingreso guarda los suyos).
- Registra gastos e ingresos con fecha, nota y gastos fijos que se anotan solos cada mes.
- Pasa dinero entre categorías y hacia o desde las monedas, y permite editar todo.
- Arrastra el sobrante de cada categoría al mes siguiente.
- Metas de ahorro (Carro y Viajes) con estimación de cuándo las alcanzas.
- Estadísticas de ingresos, gráfico mes a mes, búsqueda y filtros.
- Respaldo en archivo, recordatorio mensual y bloqueo con PIN o huella / Face ID.

## Dónde se guardan los datos

Solo en el navegador del celular (localStorage). No se suben a GitHub ni a ningún servidor.
Haz respaldos con **Ajustes → Respaldo de datos → Exportar**.

## Estructura

```
index.html            App lista para usar (se genera con npm run build)
manifest.webmanifest  Nombre e íconos para instalarla
sw.js                 Permite abrirla sin internet
icon-*.png            Íconos
src/
  template.html       Estructura de la página
  styles.css          Estilos (modo claro y oscuro)
  calc.js             Cálculos: reparto, sobrantes, metas, estadísticas
  app.js              Pantallas, acciones, respaldo y bloqueo
tests/calc.test.js    Pruebas de los cálculos
build.js              Une src/ en index.html (GitHub) y dist/claude.html (Claude)
```

## Cómo hacer cambios

Necesitas [Node.js](https://nodejs.org) 18 o más reciente.

```
npm test        # prueba los cálculos
npm run build   # genera index.html
```

Edita los archivos de `src/`, no `index.html` directamente: se sobrescribe al construir.
Si cambias `index.html` o los íconos, sube también el número de versión en `sw.js`
(`presupuesto-v3` → `presupuesto-v3`) para que los celulares descarguen la versión nueva.
