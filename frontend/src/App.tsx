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
          <Route element={<Layout />}>
            <Route index element={<Inicio />} />
            <Route path="cajitas" element={<Cajitas />} />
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
