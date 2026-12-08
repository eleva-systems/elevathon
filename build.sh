#!/usr/bin/env bash
# Build do serviço web no Render: backend Python + build do React servido pelo WhiteNoise.
set -o errexit

pip install --upgrade pip
pip install -r requirements_render.txt

# O Vite 6 precisa de Node >= 20. Se o ambiente não tiver, baixa um Node local ao projeto.
NODE_VERSION="${NODE_VERSION:-22.12.0}"
if ! command -v node >/dev/null 2>&1 || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  echo "Instalando Node ${NODE_VERSION}..."
  mkdir -p .render-node
  curl -fsSL "https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-linux-x64.tar.xz" \
    | tar -xJ -C .render-node --strip-components=1
  export PATH="$PWD/.render-node/bin:$PATH"
fi
echo "Node $(node --version)"

(cd frontend && npm ci && npm run build)

python manage.py collectstatic --no-input
python manage.py migrate

# Dados demonstrativos só com as senhas definidas no painel: sem elas o seed geraria senhas
# aleatórias e as imprimiria no log do build.
if [ -n "${SEED_DEMO_ADMIN_PASSWORD}" ] && [ -n "${SEED_DEMO_TECNICO_PASSWORD}" ]; then
  python manage.py seed_demo
else
  echo "SEED_DEMO_*_PASSWORD ausentes: seed_demo ignorado."
fi
