import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { Layout } from "./componentes/Layout";
import { ProveedorSesion } from "./sesion";
import { Inicio } from "./paginas/Inicio";
import { Cajitas } from "./paginas/Cajitas";
import { Cajita } from "./paginas/Cajita";
import { Nodo } from "./paginas/Nodo";
import { Vincular } from "./paginas/Vincular";
import { PorRecibir } from "./paginas/PorRecibir";
import { Referidos } from "./paginas/Referidos";
import { Movimientos } from "./paginas/Movimientos";
import { Datos } from "./paginas/Datos";
import { Unirse } from "./paginas/Unirse";
import { MiCajita } from "./paginas/MiCajita";
import { Garantia } from "./paginas/Garantia";
import { Lider } from "./paginas/Lider";
import { Familia } from "./paginas/Familia";
import { Seguridad } from "./paginas/Seguridad";
import { Conexion } from "./paginas/Conexion";
import { Chat } from "./paginas/Chat";
import { Comparacion } from "./paginas/Comparacion";
import { Proximos30 } from "./paginas/Proximos30";
import { UnirseCajita } from "./paginas/UnirseCajita";
import { Ingreso } from "./paginas/Ingreso";
import { NuevaCajita } from "./paginas/NuevaCajita";
import { Proyectos } from "./paginas/Proyectos";
import { Proyecto } from "./paginas/Proyecto";

function NoEncontrada() {
  return (
    <div className="vacio">
      <h1>No encontramos esta página</h1>
      <Link to="/" className="boton">Volver al inicio</Link>
    </div>
  );
}

export function App() {
  return (
    <ProveedorSesion>
      <BrowserRouter>
        <Routes>
          <Route path="/unirse/:codigo" element={<Unirse />} />
          <Route path="/unirse-cajita/:codigo" element={<UnirseCajita />} />
          <Route element={<Layout />}>
            <Route index element={<Inicio />} />
            <Route path="mi-cajita" element={<MiCajita />} />
            <Route path="mi-cajita/:id" element={<MiCajita />} />
            <Route path="garantia" element={<Garantia />} />
            <Route path="garantia/:id" element={<Garantia />} />
            <Route path="lider" element={<Lider />} />
            <Route path="familia" element={<Familia />} />
            <Route path="seguridad" element={<Seguridad />} />
            <Route path="conexion" element={<Conexion />} />
            <Route path="chat" element={<Chat />} />
            <Route path="comparacion" element={<Comparacion />} />
            <Route path="proximos-30-dias" element={<Proximos30 />} />
            <Route path="ingreso" element={<Ingreso />} />
            <Route path="proyectos" element={<Proyectos />} />
            <Route path="proyectos/:id" element={<Proyecto />} />
            <Route path="cajitas" element={<Cajitas />} />
            <Route path="cajitas/nueva" element={<NuevaCajita />} />
            <Route path="cajitas/:id" element={<Cajita />} />
            <Route path="nodos/:id" element={<Nodo />} />
            <Route path="nodos/:id/vincular" element={<Vincular />} />
            <Route path="por-recibir" element={<PorRecibir />} />
            <Route path="referidos" element={<Referidos />} />
            <Route path="movimientos" element={<Movimientos />} />
            <Route path="datos" element={<Datos />} />
            <Route path="*" element={<NoEncontrada />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ProveedorSesion>
  );
}
