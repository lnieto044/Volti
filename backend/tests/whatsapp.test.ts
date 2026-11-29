import crypto from "crypto";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { crearApp } from "../src/app";
import { crearWhatsapp, cuerpoPlantilla, estadosDelWebhook, normalizarTelefono } from "../src/servicios/whatsapp";

const base = { version: "v27.0", plantilla: "invitacion_volti", idioma: "es" };

describe("WhatsApp (Meta)", () => {
  it("normaliza el teléfono al formato internacional", () => {
    expect(normalizarTelefono("+57 315 000 0000")).toBe("+573150000000");
    expect(normalizarTelefono("573150000000")).toBe("+573150000000");
  });

  it("arma el mensaje de plantilla con parámetros y botón de enlace", () => {
    const c = cuerpoPlantilla(base, {
      telefono: "+57 315 000 0000", nombre: "Valeria Patiño", invitador: "Ana Rodríguez",
      nodo: "Campaña de lanzamiento", montoUsd: 450, fechaLimite: "2027-03-01T12:00:00.000Z", codigo: "INVABC12",
    });
    expect(c.messaging_product).toBe("whatsapp");
    expect(c.type).toBe("template");
    expect(c.to).toBe("+573150000000");
    expect(c.template.name).toBe("invitacion_volti");
    expect(c.template.components[0].parameters.map((p) => p.text).slice(0, 3)).toEqual(["Valeria", "Ana Rodríguez", "Campaña de lanzamiento"]);
    expect(c.template.components[1]).toMatchObject({ type: "button", sub_type: "url", index: "0" });
    expect(c.template.components[1].parameters[0].text).toBe("INVABC12");
  });

  it("sin credenciales usa el modo enlace", () => {
    expect(crearWhatsapp(base).modo).toBe("enlace");
    expect(crearWhatsapp({ ...base, token: "t", phoneNumberId: "123" }).modo).toBe("meta");
  });

  it("lee los estados de entrega del webhook", () => {
    const cuerpo = { object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: { statuses: [{ id: "wamid.1", status: "delivered" }] } }] }] };
    expect(estadosDelWebhook(cuerpo)).toEqual([{ id: "wamid.1", estado: "delivered" }]);
  });

  it("verifica el webhook y valida la firma", async () => {
    const { app } = crearApp({
      archivoDatos: null, urlPublica: "http://localhost:5173", usuarioDemo: "usr_001",
      whatsapp: { ...base, verifyToken: "secreto-volti", appSecret: "app-secret" },
    });
    await request(app).get("/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=otro&hub.challenge=123").expect(403);
    const ok = await request(app).get("/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=secreto-volti&hub.challenge=123").expect(200);
    expect(ok.text).toBe("123");

    const cuerpo = JSON.stringify({ entry: [] });
    const firma = "sha256=" + crypto.createHmac("sha256", "app-secret").update(cuerpo).digest("hex");
    await request(app).post("/api/webhooks/whatsapp").set("Content-Type", "application/json").set("x-hub-signature-256", "sha256=mala").send(cuerpo).expect(401);
    await request(app).post("/api/webhooks/whatsapp").set("Content-Type", "application/json").set("x-hub-signature-256", firma).send(cuerpo).expect(200);
  });
});
