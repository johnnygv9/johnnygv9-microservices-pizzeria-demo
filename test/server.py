import http.server
import socketserver
import os


PORT = 1234
FOLDER = "../projekt/frontend"   # path to the frontend folder



os.chdir(FOLDER)

Handler = http.server.SimpleHTTPRequestHandler

with socketserver.TCPServer(("", PORT), Handler) as httpd:
    print("")
    print("==============================================")
    print(f"Serving your frontend on: http://localhost:{PORT}")
    print("Press CTRL+C to stop.")
    print("==============================================")
    print("")
    httpd.serve_forever()
