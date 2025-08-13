import http from 'node:http';

http.createServer((req, res) => {
  const { method, url } = req;

  if (url === "/" && method === "GET") {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Hello, World!?\n');
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found\n');
  }
}).listen(3000, () => {
  console.log('Server running at http://localhost:3000/');
});

