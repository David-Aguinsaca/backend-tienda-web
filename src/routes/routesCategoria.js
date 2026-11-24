//Llamar al Router de express (con llaves: solo traemos Router)
const { Router } = require('express');

//Llamamos al controlador de productos
const control = require('../Controllers/ControllerCategoria.js');
const verificarToken = require('../middlewares/verficarToken.js');
const soloAdmin = require('../middlewares/soloAdmin.js');

const routesCategoria = Router();

//Rutas de productos
routesCategoria.get('/', control.listarCategorias);
routesCategoria.get('/:id', control.obtenerCategoriaPorId);
routesCategoria.post('/', verificarToken, soloAdmin, control.crearCategoria);
routesCategoria.put('/:id', verificarToken, soloAdmin, control.actualizarCategoria);
routesCategoria.delete('/:id', verificarToken, soloAdmin, control.eliminarCategoria);

module.exports = routesCategoria;