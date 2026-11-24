//Llamar al Router de express (con llaves: solo traemos Router)
const { Router } = require('express');

//Llamamos al controlador de productos
const control = require('../Controllers/ControllerProducto.js');
const verificarToken = require('../middlewares/verficarToken.js');
const soloAdmin = require('../middlewares/soloAdmin.js');

const routesProductos = Router();

//Rutas de productos
routesProductos.get('/', control.listarProductos);
routesProductos.get('/:id', control.obtenerProductoPorId);
routesProductos.post('/', verificarToken, soloAdmin, control.crearProducto);
routesProductos.put('/:id', verificarToken, soloAdmin, control.actualizarProducto);
routesProductos.delete('/:id', verificarToken, soloAdmin, control.eliminarProducto);

module.exports = routesProductos;
