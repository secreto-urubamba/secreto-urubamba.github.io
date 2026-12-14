# Carta Secreto Cocktail and Food · GitHub Pages

## Estructura
- `index.html`, `css/`, `js/` → carta pública
- `data/menu.json` → todo el contenido (negocio, categorías, platos, precios)
- `images/` → imágenes (logo, portada, ambiente y fotos de platos)
- `admin/` → panel para editar y publicar desde el navegador

## Puesta en marcha
1. Crea un repositorio y sube todo el contenido de esta carpeta (incluye `.nojekyll`).
2. Copia tus imágenes a `images/` con estos nombres: `logo.png` (logotipo dorado), `portada.png`, `ambiente.png` (letrero circular). Si no existen, la carta funciona igual sin ellas.
3. Settings → Pages → Deploy from a branch → `main` / root. Activa **Enforce HTTPS**.
4. Panel: `https://USUARIO.github.io/REPO/admin/`

## Token del panel (fine-grained)
GitHub → Settings → Developer settings → Fine-grained tokens → Generate:
- Resource owner: tu cuenta · Repository access: **Only select repositories** → solo este repo
- Permissions → Repository → **Contents: Read and write** (nada más)
- Expiration: 30–90 días (renuévalo al vencer)

## Seguridad
- **El control real de acceso es el token**: solo quien lo tenga puede escribir en el repo. En un sitio estático una contraseña "en el HTML" no protege nada, por eso no se usa.
- El token queda solo en memoria (no en localStorage/cookies), se pide cada sesión, se cierra a los 15 min de inactividad y el panel verifica que tenga permiso de escritura.
- Activa 2FA en tu cuenta de GitHub. No compartas ni pegues el token en otro sitio; si se filtra, revócalo en GitHub.
- CSP estricta en ambas páginas (sin scripts inline ni de terceros; el panel solo se conecta a `api.github.com`), sin `innerHTML` (todo con `textContent`), validación y recorte de todos los campos al leer y al guardar, enlaces permitidos solo `https://`, `tel:` y `wa.me`.
- Imágenes: solo JPG/PNG/WebP ≤ 12 MB; se redimensionan (máx. 1400 px) y se recodifican a WebP, lo que elimina EXIF/GPS; los nombres los genera el panel (no se usan los del archivo); la carta solo acepta rutas `images/<nombre>.(webp|jpg|png)`.
- Anti-clickjacking en el panel, `noindex`, `robots.txt`, `Referrer-Policy`, bloqueo tras 5 intentos fallidos (cosmético; GitHub aplica sus propios límites).
- Límites de GitHub Pages: no permite cabeceras HTTP propias; por eso la CSP va en `<meta>` y `frame-ancestors` no se puede aplicar (se compensa con el script anti-iframe).
- `menu.json` y las imágenes son públicos por naturaleza: no guardes datos privados ahí.
- Opcional: protege `main` con reglas de rama. Ojo: si exigen Pull Request, el panel no podrá publicar directo.

## Uso del panel
Edita → **Publicar cambios** (sube imágenes nuevas y `menu.json` como commits). Los cambios se ven en 1–2 minutos. "Descargar respaldo" guarda una copia del JSON. Las imágenes que dejes de usar siguen en `images/`; bórralas desde GitHub si quieres.
