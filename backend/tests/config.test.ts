import fs from "fs";
import os from "os";
import path from "path";
import { describe, expect, it } from "vitest";
import { cargarEnv } from "../src/config";

describe("backend/.env", () => {
  it("carga valores, ignora comentarios y vacíos, y no pisa variables del sistema", () => {
    const archivo = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "volti-")), ".env");
    fs.writeFileSync(archivo, "# comentario\nVOLTI_PRUEBA_A=uno\nVOLTI_PRUEBA_B=\"dos dos\"\nVOLTI_PRUEBA_C=\nVOLTI_PRUEBA_D=archivo\n");
    process.env.VOLTI_PRUEBA_D = "sistema";
    cargarEnv(archivo);
    expect(process.env.VOLTI_PRUEBA_A).toBe("uno");
    expect(process.env.VOLTI_PRUEBA_B).toBe("dos dos");
    expect(process.env.VOLTI_PRUEBA_C).toBeUndefined();
    expect(process.env.VOLTI_PRUEBA_D).toBe("sistema");
  });
});
