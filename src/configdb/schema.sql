CREATE TABLE IF NOT EXISTS categorias (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS productos (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(200) NOT NULL,
  precio NUMERIC(10, 2) NOT NULL CHECK (precio > 0),
  stock INTEGER NOT NULL CHECK (stock >= 0),
  categoria_id INTEGER NOT NULL REFERENCES categorias(id),
  imagen_url TEXT,
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS clientes (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  rol VARCHAR(30) NOT NULL DEFAULT 'cliente',
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pedidos (
  id SERIAL PRIMARY KEY,
  cliente_id INTEGER NOT NULL REFERENCES clientes(id),
  fecha TIMESTAMP NOT NULL DEFAULT NOW(),
  estado VARCHAR(30) NOT NULL DEFAULT 'pendiente',
  total NUMERIC(10, 2) NOT NULL DEFAULT 0,
  codigo UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  entregado_en TIMESTAMP
);

CREATE TABLE IF NOT EXISTS detalle_pedido (
  id SERIAL PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  precio_unitario NUMERIC(10, 2) NOT NULL,
  subtotal NUMERIC(10, 2) NOT NULL
);

INSERT INTO categorias (nombre, activo)
SELECT v.nombre, TRUE
FROM (
  VALUES
    ('Electrónica'),
    ('Periféricos'),
    ('Accesorios')
) AS v(nombre)
WHERE NOT EXISTS (SELECT 1 FROM categorias);

INSERT INTO productos (nombre, precio, stock, categoria_id, imagen_url, activo)
SELECT v.nombre, v.precio, v.stock, c.id, v.imagen_url, TRUE
FROM (
  VALUES
    ('Mouse Inalámbrico', 18.50, 25, 'Periféricos', NULL),
    ('Teclado Mecánico', 55.00, 15, 'Periféricos', NULL),
    ('Monitor 24 pulgadas', 185.00, 8, 'Electrónica', NULL),
    ('Audífonos USB-C', 32.00, 20, 'Accesorios', NULL)
) AS v(nombre, precio, stock, categoria, imagen_url)
JOIN categorias c ON c.nombre = v.categoria
WHERE NOT EXISTS (SELECT 1 FROM productos);

INSERT INTO clientes (nombre, email, password, rol, activo)
VALUES
  ('Administrador', 'admin@tienda.local', '$2b$10$/kW4PG83os2yyIfCS2gwhebhitTun0VnMy181vKlLngT9W.Ynizwq', 'admin', TRUE),
  ('Cliente Demo', 'cliente@tienda.local', '$2b$10$KPoV8xJ9eJcF7csF2sR4s..ns8vDSBdIAoW/zonT1XsDORwGLHe2e', 'cliente', TRUE)
ON CONFLICT (email) DO NOTHING;
