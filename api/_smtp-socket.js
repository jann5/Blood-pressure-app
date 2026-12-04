import net from "node:net";
import tls from "node:tls";

// Cloudflare Workers cannot open TCP connections to a bare IP address, and nodemailer resolves the SMTP host to an
// IP itself. On Workers this hook opens the connection by hostname instead. Elsewhere it is undefined.
function connectByHostname(options, callback) {
  const host = String(options.host ?? "");
  const port = Number(options.port ?? (options.secure ? 465 : 587));
  const secured = Boolean(options.secure);
  let done = false;
  const finish = (error, socket) => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    if (error) callback(error);
    else callback(null, { connection: socket, secured });
  };
  const socket = secured
    ? tls.connect({ host, port, servername: options.tls?.servername ?? host }, () => finish(null, socket))
    : net.connect({ host, port }, () => finish(null, socket));
  const timer = setTimeout(() => { socket.destroy(); finish(new Error(`SMTP connect timeout to ${host}:${port}`)); }, options.connectionTimeout ?? 10_000);
  socket.once("error", (error) => finish(error));
}

const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
export const smtpGetSocket = onWorkers ? connectByHostname : undefined;
