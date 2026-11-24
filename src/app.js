
// Carga Express y las rutas de cada recurso.
const express = require('express');

const routesProductos = require('./routes/routesProductos.js');
const routesCategoria = require('./routes/routesCategoria.js')
const routesPedido = require('./routes/routesPedidos.js');
const routesAuth = require('./routes/routesAuth.js');
// Crea la aplicación y permite recibir cuerpos de solicitud en formato JSON.
const app = express();
app.use(express.json());

// CORS: deja que Angular (otro puerto) llame a la API desde el navegador
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', process.env.FRONT_URL || 'http://localhost:4200');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE');
    // El navegador pregunta primero con OPTIONS ("¿puedo?"): respondemos que sí
    if (req.method === 'OPTIONS') {
        return res.sendStatus(204);
    }
    next();
});


// Agrupa los endpoints de productos bajo el prefijo /productos.
app.use('/productos', routesProductos);

// Agrupa los endpoints de categorías bajo el prefijo /categorias.
app.use('/categorias',routesCategoria);

// Agrupa los endpoints de autenticación bajo el prefijo /auth.
app.use('/auth',routesAuth);

//Agrupar los endpoints de pedidos bajo el prefijo /pedidos
app.use('/pedidos',routesPedido);

// Responde con 404 cuando ninguna ruta anterior coincide con la solicitud.
app.use((req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
});

// Middleware de errores de Express: registra el detalle y devuelve un error genérico.
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Error interno del servidor' });
});

// Exporta la aplicación para que main.js pueda iniciar el servidor.
module.exports = app;
