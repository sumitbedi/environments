#!/usr/bin/env python3
"""Environments: local server.

Serves the page on http://127.0.0.1:8376 and relays the screen of an Android phone to it.
The phone side is scrcpy's own server, started over adb (USB or Wi-Fi); this file only forwards
its H.264 video packets to the browser. Nothing leaves this computer, nothing is recorded here,
and no touches or keys are sent to the phone.

  python3 serve.py            start, and open the page
  python3 serve.py --no-open  start without opening a browser
  python3 serve.py --wifi     with the phone on USB: switch it to Wi-Fi so the cable can come out
  python3 serve.py --test     print what the server sees and read three video packets
"""
import http.server as http, subprocess as sp, os, socket, secrets, time, struct, json, pathlib, shutil, re, threading, select, sys, webbrowser, urllib.parse

HOST, PORT = '127.0.0.1', 8376
ROOT = pathlib.Path(__file__).resolve().parent
os.chdir(ROOT)
os.environ['PATH'] = os.pathsep.join([p for p in ('/opt/homebrew/bin', '/usr/local/bin') if os.path.isdir(p)] + [os.environ.get('PATH', '')])
WIFI = ROOT / '.phone-wifi'   # last Wi-Fi address of the phone, e.g. 192.168.1.20:5555 (git-ignored)


def adb(*args, timeout=12):
    return sp.check_output(['adb', *args], timeout=timeout, stderr=sp.STDOUT, text=True).strip()


def rows():
    """One dict per phone adb can see: serial, state, model, wifi."""
    out = []
    for line in adb('devices', '-l').splitlines()[1:]:
        parts = line.split()
        if len(parts) < 2: continue
        info = dict(p.split(':', 1) for p in parts[2:] if ':' in p)
        serial = parts[0]
        out.append({'serial': serial, 'state': parts[1], 'model': info.get('model', 'Android phone').replace('_', ' '),
                    'wifi': ':' in serial or '._adb-tls' in serial})
    return out


def device():
    """Pick a phone (USB first, then Wi-Fi) and say whether it is ready to mirror."""
    if not shutil.which('adb'): return {'ready': False, 'message': 'adb is not installed. See the README, or use Share window.'}
    if not shutil.which('scrcpy'): return {'ready': False, 'message': 'scrcpy is not installed. See the README, or use Share window.'}
    version = scrcpy_version()
    if int(version.split('.')[0] or 0) < 5: return {'ready': False, 'message': f'scrcpy 5 or newer is needed (found {version}). Update it, or use Share window.'}
    try:
        found = rows()
        if not any(r['state'] == 'device' for r in found) and WIFI.exists():
            try: adb('connect', WIFI.read_text().strip(), timeout=6)
            except Exception: pass
            found = rows()
    except Exception:
        return {'ready': False, 'message': 'adb is not responding. Run "adb devices" in a terminal.'}
    ready = [r for r in found if r['state'] == 'device']
    pick = ([r for r in ready if not r['wifi']] or ready or found or [None])[0]
    if not pick: return {'ready': False, 'message': 'No phone found. Connect an Android phone, or use Share window.'}
    if pick['state'] == 'unauthorized': return {'ready': False, 'message': 'Unlock the phone and allow USB debugging.'}
    if pick['state'] != 'device': return {'ready': False, 'message': 'The phone is offline. Unplug it and plug it back in.'}
    return {'ready': True, 'serial': pick['serial'], 'name': pick['model'], 'via': 'Wi-Fi' if pick['wifi'] else 'USB', 'message': pick['model'] + ' connected'}


_version = None
def scrcpy_version():
    """Installed scrcpy version, e.g. '5.0.1'. The phone-side server must be started with the same one."""
    global _version
    if _version is None:
        try: _version = re.search(r'(\d+(?:\.\d+)*)', sp.check_output(['scrcpy', '--version'], text=True, timeout=8)).group(1)
        except Exception: _version = '0'
    return _version


def scrcpy_server():
    """The scrcpy-server file that ships with the installed scrcpy."""
    exe = pathlib.Path(shutil.which('scrcpy'))
    places = [os.environ.get('SCRCPY_SERVER_PATH')]
    for base in (exe, exe.resolve()):
        places += [base.parent.parent / 'share/scrcpy/scrcpy-server', base.parent / 'scrcpy-server']
    places += ['/usr/share/scrcpy/scrcpy-server', '/usr/local/share/scrcpy/scrcpy-server']
    for p in places:
        if p and pathlib.Path(p).is_file(): return pathlib.Path(p)
    raise RuntimeError('scrcpy-server not found. Set SCRCPY_SERVER_PATH to its location.')


def packets(serial, client=None):
    """Start scrcpy's server on the phone and yield its video packets (12-byte header + H.264 data)."""
    s = ['-s', serial]
    version = scrcpy_version()
    ident = '%08x' % secrets.randbelow(2 ** 31)
    remote = '/data/local/tmp/environments-' + ident + '.jar'
    adb(*s, 'push', str(scrcpy_server()), remote, timeout=30)
    port = proc = sock = None
    try:
        port = adb(*s, 'forward', 'tcp:0', 'localabstract:scrcpy_' + ident)
        proc = sp.Popen(['adb', *s, 'shell', 'CLASSPATH=' + remote, 'app_process', '/', 'com.genymobile.scrcpy.Server', version,
                         'scid=' + ident, 'tunnel_forward=true', 'audio=false', 'control=false', 'cleanup=false',
                         'send_device_meta=false', 'send_stream_meta=false', 'video_codec=h264', 'video_bit_rate=8000000',
                         'max_size=1440', 'max_fps=60', 'log_level=warn'])
        for _ in range(100):
            if proc.poll() is not None: raise RuntimeError('scrcpy stopped')
            sock = socket.create_connection((HOST, int(port)), timeout=4)
            if sock.recv(1) == b'\0': break
            sock.close(); time.sleep(.06)
        else:
            raise RuntimeError('no video socket')
        sock.settimeout(None)
        if client:   # stop as soon as the browser tab goes away
            def watch():
                try:
                    while proc.poll() is None:
                        if select.select([client], [], [], .3)[0] and not client.recv(1, socket.MSG_PEEK):
                            sock.shutdown(socket.SHUT_RDWR); break
                except OSError: pass
            threading.Thread(target=watch, daemon=True).start()
        f = sock.makefile('rb')
        while True:
            if not f.peek(1): break
            header = f.read(12)
            if len(header) != 12: break
            flags, size = struct.unpack('>QI', header)
            if size > 16000000: raise RuntimeError('unexpected packet')
            data = f.read(size)
            if len(data) != size: break
            yield header + data
    finally:
        if sock: sock.close()
        if proc:
            proc.terminate()
            try: proc.wait(2)
            except Exception: proc.kill()
        if port:
            try: adb(*s, 'forward', '--remove', 'tcp:' + port)
            except Exception: pass
        try: adb(*s, 'shell', 'rm', '-f', remote)
        except Exception: pass


lock = threading.Lock()   # one mirror at a time


class Site(http.SimpleHTTPRequestHandler):
    extensions_map = {**http.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary'}
    protocol_version = 'HTTP/1.0'

    def log_message(self, *args): pass

    def end_headers(self):
        self.send_header('Cross-Origin-Resource-Policy', 'same-origin')
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def list_directory(self, path): self.send_error(403)

    def static_ok(self):
        # Only this computer's own browser, on this page's own address, may talk to the server.
        if self.headers.get('Host') not in (f'{HOST}:{PORT}', f'localhost:{PORT}'): self.send_error(403); return False
        path = urllib.parse.unquote(self.path.split('?', 1)[0].split('#', 1)[0])
        if any(part.startswith('.') for part in re.split(r'[/\\]', path)): self.send_error(404); return False   # no dotfiles, no climbing out
        return True

    def do_HEAD(self):
        if self.static_ok(): super().do_HEAD()

    def do_GET(self):
        path = self.path.split('?', 1)[0]
        if path not in ('/device', '/feed'):
            if self.static_ok(): super().do_GET()
            return
        if self.headers.get('Host') not in (f'{HOST}:{PORT}', f'localhost:{PORT}'): return self.send_error(403)
        # A custom header that other websites cannot send without this server's permission.
        if self.headers.get('X-Environments') != 'local': return self.send_error(403)
        state = device()
        if path == '/device':
            body = json.dumps({k: v for k, v in state.items() if k != 'serial'}).encode()
            self.send_response(200); self.send_header('Content-Type', 'application/json'); self.end_headers(); self.wfile.write(body); return
        if not state['ready']: return self.send_error(503)
        if not lock.acquire(False): return self.send_error(409)
        try:
            self.send_response(200); self.send_header('Content-Type', 'application/octet-stream'); self.end_headers()
            for chunk in packets(state['serial'], self.connection): self.wfile.write(chunk)
        except (ConnectionError, TimeoutError): pass
        except Exception as e: print('Mirror stopped:', e, flush=True)
        finally: lock.release()


def wifi():
    """Switch a USB-connected phone to adb over Wi-Fi and remember its address."""
    usb = [r for r in rows() if r['state'] == 'device' and not r['wifi']]
    if not usb: sys.exit('Connect the phone by USB first and allow USB debugging, then run this again.')
    s = ['-s', usb[0]['serial']]
    found = re.search(r'inet (\d+\.\d+\.\d+\.\d+)', adb(*s, 'shell', 'ip', '-f', 'inet', 'addr', 'show', 'wlan0'))
    if not found: sys.exit('The phone is not on Wi-Fi. Join the same network as this computer and try again.')
    address = found.group(1) + ':5555'
    adb(*s, 'tcpip', '5555'); time.sleep(3)
    print(adb('connect', address))
    if not any(r['serial'] == address and r['state'] == 'device' for r in rows()):
        sys.exit('Could not reach ' + address + '. Check both are on the same Wi-Fi, look for a prompt on the phone, and try again.')
    WIFI.write_text(address + '\n')
    print('Done. Unplug the cable and press Mirror phone. This lasts until the phone restarts.')


if __name__ == '__main__':
    if '--wifi' in sys.argv:
        wifi()
    elif '--test' in sys.argv:
        state = device(); print(state, flush=True)
        if state['ready']:
            g = packets(state['serial'])
            try:
                for _ in range(3):
                    c = next(g); print(len(c), 'bytes', flush=True)
            finally: g.close()
    else:
        url = f'http://{HOST}:{PORT}/'
        try:
            server = http.ThreadingHTTPServer((HOST, PORT), Site)
        except OSError:
            print('Environments is already running at', url)
            if '--no-open' not in sys.argv: webbrowser.open(url)
            sys.exit(0)
        for tool in ('adb', 'scrcpy'):
            if not shutil.which(tool): print(f'Note: {tool} is not installed, so Android mirroring is off. Share window and dropped files still work.')
        print('Environments is running at', url, '\nKeep this window open. Press Ctrl-C to stop.', flush=True)
        if '--no-open' not in sys.argv: threading.Timer(.4, webbrowser.open, [url]).start()
        try: server.serve_forever()
        except KeyboardInterrupt: print('\nStopped.')
