// Importar la conexión a la base de datos
const pool = require('../configdb/db.js');

// ─── Helpers internos que reciben un client de transacción ───────────────────

// Inserta la cabecera del pedido (sin total aún)
async function _crearCabecera(client, cliente_id) {
    const r = await client.query(
        `INSERT INTO pedidos (cliente_id)
         VALUES ($1)
         RETURNING id, cliente_id, fecha, estado, total`,
        [cliente_id]);
    return r.rows[0];
}

// Inserta una línea de detalle; el precio se copia de la tabla productos
async function _agregarDetalle(client, pedido_id, producto_id, cantidad) {
    const s = await client.query(
        `UPDATE productos
         SET stock = stock - $2::int
         WHERE id = $1 AND activo = true AND stock >= $2::int
         RETURNING nombre, precio, stock`,
        [producto_id, cantidad]);

    if (!s.rows[0]) {
        const p = await client.query(
            'SELECT nombre, stock FROM productos WHERE id = $1 AND activo = true', [producto_id]);
        const error = new Error(p.rows[0]
            ? `Stock insuficiente: "${p.rows[0].nombre}" tiene ${p.rows[0].stock} y pediste ${cantidad}`
            : `Producto ${producto_id} no disponible`);
        error.status = 409;   // conflicto con el estado actual del inventario
        throw error;          // crearPedidoCompleto hace ROLLBACK: no queda nada a medias
    }

     const r = await client.query(
        `INSERT INTO detalle_pedido
             (pedido_id, producto_id, cantidad, precio_unitario, subtotal)
         VALUES ($1, $2, $3::int, $4::numeric, $4::numeric * $3::int)
         RETURNING producto_id, cantidad, precio_unitario, subtotal`,
        [pedido_id, producto_id, cantidad, s.rows[0].precio]);
    return r.rows[0];
}

// Calcula el total sumando los subtotales del detalle
async function _actualizarTotal(client, pedido_id) {
    const r = await client.query(
        `UPDATE pedidos
         SET total = (SELECT COALESCE(SUM(subtotal), 0)
                      FROM detalle_pedido WHERE pedido_id = $1)
         WHERE id = $1
         RETURNING id, cliente_id, fecha, estado, total`,
        [pedido_id]);
    return r.rows[0];
}

// ─── Función transaccional pública ───────────────────────────────────────────

/**
 * Crea un pedido completo dentro de una única transacción.
 * Si cualquier paso falla se hace ROLLBACK y se relanza el error.
 *
 * @param {number}   cliente_id  - ID del cliente (viene del JWT, no del body)
 * @param {Array}    items       - [{ producto_id, cantidad }, ...]
 * @returns {{ ...pedido, detalle: [] }}
 */
async function crearPedidoCompleto(cliente_id, items) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // 1. Cabecera del pedido
        const pedido = await _crearCabecera(client, cliente_id);

        // 2. Líneas de detalle (una por ítem)
        for (const it of items) {
            await _agregarDetalle(client, pedido.id, it.producto_id, it.cantidad);
        }

        // 3. Total = suma de subtotales
        const pedidoFinal = await _actualizarTotal(client, pedido.id);

        // 4. Detalle para devolver en la respuesta (dentro de la misma transacción)
        const { rows: detalle } = await client.query(
            `SELECT d.producto_id, p.nombre AS producto,
                    d.cantidad, d.precio_unitario, d.subtotal
             FROM detalle_pedido d
             JOIN productos p ON p.id = d.producto_id
             WHERE d.pedido_id = $1
             ORDER BY d.id`,
            [pedido.id]);

        await client.query('COMMIT');
        return { ...pedidoFinal, detalle };

    } catch (error) {
        await client.query('ROLLBACK');
        throw error;   // el controlador captura y responde con 500
    } finally {
        client.release(); // devuelve la conexión al pool siempre
    }
}

// ─── Consultas de solo lectura (siguen usando pool directamente) ──────────────

// Mis pedidos: solo los del cliente del token
async function listarPedidosDeCliente(cliente_id) {
    const r = await pool.query(
        `SELECT id, fecha, estado, total
         FROM pedidos
         WHERE cliente_id = $1
         ORDER BY id DESC`,
        [cliente_id]);
    return r.rows;
}

// Un pedido: el id Y el dueño deben coincidir
async function obtenerPedido(id, cliente_id) {
    const r = await pool.query(
        `SELECT id, cliente_id, fecha, estado, total, codigo
         FROM pedidos
         WHERE id = $1 AND cliente_id = $2`,
        [id, cliente_id]);
    return r.rows[0];
}

// Las líneas del pedido con el nombre del producto (JOIN)
async function obtenerDetalle(pedido_id) {
    const r = await pool.query(
        `SELECT d.producto_id, p.nombre AS producto,
                d.cantidad, d.precio_unitario, d.subtotal
         FROM detalle_pedido d
         JOIN productos p ON p.id = d.producto_id
         WHERE d.pedido_id = $1
         ORDER BY d.id`,
        [pedido_id]);
    return r.rows;
}
// Lo que ve quien escanea el QR: se busca por el CÓDIGO, nunca por el id
async function obtenerPorCodigo(codigo) {
    const r = await pool.query(
        `SELECT p.id, p.fecha, p.estado, p.total, p.entregado_en,
                c.nombre AS cliente
         FROM pedidos p
         JOIN clientes c ON c.id = p.cliente_id
         WHERE p.codigo = $1`,
        [codigo]);
    return r.rows[0];
}
async function entregarPorCodigo(codigo) {
    const r = await pool.query(
        `UPDATE pedidos
         SET estado = 'entregado', entregado_en = NOW()
         WHERE codigo = $1
           AND estado IN ('pendiente', 'pagado', 'enviado')
         RETURNING id, estado, total, entregado_en`,
        [codigo]);
    return r.rows[0];
}

// Panel del admin: TODOS los pedidos con el nombre del cliente (JOIN)
async function listarTodos() {
    const r = await pool.query(
        `SELECT p.id, p.fecha, p.estado, p.total, p.entregado_en,
                c.nombre AS cliente
         FROM pedidos p
         JOIN clientes c ON c.id = p.cliente_id
         ORDER BY p.id DESC`);
    return r.rows;
}

// El admin mueve el pedido de estado; devuelve undefined si el id no existe
async function cambiarEstado(id, estado) {
    const r = await pool.query(
        `UPDATE pedidos
         SET estado = $2::text,
             entregado_en = CASE WHEN $2::text = 'entregado' THEN NOW() ELSE entregado_en END
         WHERE id = $1
         RETURNING id, cliente_id, fecha, estado, total, entregado_en`,
        [id, estado]);
    return r.rows[0];
}


module.exports = {
    crearPedidoCompleto,          // transaccional (uso principal en el controlador)
    listarPedidosDeCliente,
    obtenerPedido,
    obtenerDetalle,
    obtenerPorCodigo,
    entregarPorCodigo,
    listarTodos,
    cambiarEstado
};