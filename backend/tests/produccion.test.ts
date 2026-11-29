import fs from "fs";
import os from "os";
import path from "path";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { crearApp } from "../src/app";
import { mensajesDelWebhook } from "../src/servicios/whatsapp";

const meta = { version: "v27.0", plantilla: "invitacion_volti", idioma: "es", token: "token-de-prueba", phoneNumberId: "123456789" };

describe("Listo para producción", () => {
  it("lee los mensajes que llegan por el webhook", () => {
    const cuerpo = {
      entry: [{ changes: [{ field: "messages", value: { contacts: [{ wa_id: "573001112222", profile: { name: "Valeria" } }], messages: [{ id: "wamid.9", from: "573001112222", type: "text", text: { body: "¿Y cómo sé que me pagan?" } }] } }] }],
    };
    expect(mensajesDelWebhook(cuerpo)).toEqual([{ id: "wamid.9", de: "573001112222", texto: "¿Y cómo sé que me pagan?", nombre: "Valeria" }]);
  });

  it("no envía por Meta a números fuera de la lista del piloto ni pasa el tope diario", async () => {
    const piloto = crearApp({ archivoDatos: null, urlPublica: "https://volti.app", usuarioDemo: "usr_001", whatsapp: { ...meta, appSecret: "s", destinosPermitidos: ["573009998888"] } }).app;
    const inv = await request(piloto).post("/api/nodos/nod_004/invitaciones").send({ nombre: "Sebas Dev", telefono: "+57 300 111 2222", oficio: "desarrollo_app", tono: "cercano" }).expect(201);
    const r = await request(piloto).post(`/api/invitaciones/${inv.body.id}/enviar`).expect(409);
    expect(r.body.error).toMatch(/lista de números permitidos/);

    const sinCupo = crearApp({ archivoDatos: null, urlPublica: "https://volti.app", usuarioDemo: "usr_001", whatsapp: { ...meta, appSecret: "s", limiteDia: 0 } }).app;
    const inv2 = await request(sinCupo).post("/api/nodos/nod_004/invitaciones").send({ nombre: "Sebas Dev", telefono: "+57 300 111 2222", oficio: "desarrollo_app", tono: "cercano" }).expect(201);
    const r2 = await request(sinCupo).post(`/api/invitaciones/${inv2.body.id}/enviar`).expect(409);
    expect(r2.body.error).toMatch(/tope/);
  });

  it("con Meta conectado, el webhook exige la firma de la app", async () => {
    const app = crearApp({ archivoDatos: null, urlPublica: "https://volti.app", usuarioDemo: "usr_001", whatsapp: meta }).app;
    await request(app).post("/api/webhooks/whatsapp").set("Content-Type", "application/json").send(JSON.stringify({ entry: [] })).expect(401);
  });

  it("restaurar los datos pide la clave de administración", async () => {
    const app = crearApp({ archivoDatos: null, urlPublica: "https://volti.app", usuarioDemo: "usr_201", claveAdmin: "clave-segura" }).app;
    await request(app).post("/api/datos/reiniciar").expect(403);
    await request(app).post("/api/datos/reiniciar").set("x-clave-admin", "otra").expect(403);
    await request(app).post("/api/datos/reiniciar").set("x-clave-admin", "clave-segura").expect(200);
  });

  it("los links de invitación traen su propia vista previa para WhatsApp", async () => {
    const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), "volti-web-"));
    fs.writeFileSync(
      path.join(carpeta, "index.html"),
      '<html><head><title>VOLTI</title><meta name="description" content="x" /><meta property="og:title" content="x" /><meta property="og:description" content="x" /><meta property="og:url" content="x" /></head><body><div id="root"></div></body></html>',
    );
    const app = crearApp({ archivoDatos: null, urlPublica: "https://volti.app", usuarioDemo: "usr_201", frontend: carpeta }).app;
    const r = await request(app).get("/unirse-cajita/QUISPE5").expect(200);
    expect(r.text).toContain("<title>Lucía te invitó a «Familia Quispe»</title>");
    expect(r.text).toContain('property="og:url" content="https://volti.app/unirse-cajita/QUISPE5"');
    expect(r.text).toContain('<div id="root">');
    const inv = await request(app).post("/api/nodos/nod_004/invitaciones").set("x-usuario-id", "usr_001").send({ nombre: "Sebas Dev", oficio: "desarrollo_app", tono: "cercano" }).expect(201);
    const nodo = await request(app).get(`/api?pagina=unirse&codigo=${inv.body.codigo}`).expect(200);
    expect(nodo.text).toContain("<title>Ana te invita a «Desarrollo de la app»</title>");
    expect(nodo.text).toMatch(/US\$ 1\.200 reservado/);
  });
});
