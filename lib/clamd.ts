import { createConnection } from "node:net";

function request(data: Buffer) {
  return new Promise<string>((resolve) => {
    const socket = createConnection({ host: "clam", port: 3310 });
    let reply = "";
    const finish = (value = "") => {
      clearTimeout(timeout);
      socket.destroy();
      resolve(value);
    };
    const timeout = setTimeout(() => finish(), 10000);
    socket.once("connect", () => socket.write(data));
    socket.on("error", () => finish());
    socket.once("end", () => finish());
    socket.on("data", (chunk) => {
      reply += chunk.toString("ascii");
      if (reply.length > 1024) return finish();
      if (reply.endsWith("\0")) finish(reply.slice(0, -1));
    });
  });
}

export async function scannerStatus() {
  const version = await request(Buffer.from("zVERSION\0"));
  const date = Date.parse(version.split("/")[2] + " UTC");
  const age = Date.now() - date;
  return {
    version,
    ready: version.startsWith("ClamAV ") && age >= 0 && age <= 86400000,
  };
}

export async function inspectStream(bytes: Buffer) {
  if (!bytes.length || bytes.length > 2097152 || !(await scannerStatus()).ready)
    return false;
  const size = Buffer.alloc(4);
  size.writeUInt32BE(bytes.length);
  return (
    (await request(
      Buffer.concat([Buffer.from("zINSTREAM\0"), size, bytes, Buffer.alloc(4)]),
    )) === "stream: OK"
  );
}
