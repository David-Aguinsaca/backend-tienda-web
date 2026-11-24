//Llamar al Router de express (con llaves: solo traemos Router)
const { Router } = require('express');

//Controlador de pedidos y el guardia que revisa el token
const control = require('../Controllers/ControllerPedido.js');
const verificarToken = require('../middlewares/verficarToken.js');
const soloAdmin = require('../middlewares/soloAdmin.js');


const routesPedido = Router();

//Todas las rutas de pedidos piden sesión
routesPedido.post('/', verificarToken, control.crearPedido);
routesPedido.get('/', verificarToken, control.listarMisPedidos);
routesPedido.get('/:id/qr',verificarToken, control.generarQR);
routesPedido.get('/:id', verificarToken, control.obtenerPedido);


routesPedido.get('/verificar/:codigo', control.verificarQR);
routesPedido.patch('/verificar/:codigo/entregar', verificarToken, soloAdmin, control.entregarPedido);
routesPedido.get('/admin/todos' ,verificarToken, soloAdmin, control.listarTodos);
routesPedido.patch('/:id/estado', verificarToken, soloAdmin, control.cambiarEstado);


module.exports = routesPedido;