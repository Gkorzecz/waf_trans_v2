import Fastify from "fastify"; // main framework
import path from "path"; // for path manipulations
import fastifyStatic from "@fastify/static"; // for serving static files (avatars, imgs, etc.)
import { fileURLToPath } from "url"; // Importez fileURLToPath

// Determine __dirname in ES module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const fastify = Fastify({
  logger: false,
  // Important if you are behind nginx/proxy (otherwise secure cookie can bug) in production
  trustProxy: true
});

// Servir les fichiers statiques issus du build Vite
fastify.register(fastifyStatic, {
  root: path.join(__dirname, 'dist'),
  prefix: '/', 
});

// Pour gérer le routage de React (Single Page Application)
// Si une route n'est pas un fichier statique, on renvoie index.html
fastify.setNotFoundHandler((request, reply) => {
  reply.sendFile('index.html');
});


const start = async () => {
  try {
    // Écoute sur 0.0.0.0 pour être accessible via le réseau Docker
    await fastify.listen({ port: 3000, host: '0.0.0.0' });
    console.log("Serveur Fastify en ligne sur le port 3000");
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};
start();