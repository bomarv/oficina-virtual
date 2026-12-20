# Genera ../index.html a partir de este código (requiere Node 22+)
set -e
cd "$(dirname "$0")"
npm install trystero@0.27.0 esbuild
npx esbuild main.js --bundle --format=iife --minify --target=es2022 --outfile=bundle.js
python3 -c "b=open('bundle.js').read();h=open('index.html').read();open('../index.html','w').write(h.replace('<script>/*BUNDLE*/</script>','<script>'+b+'</script>'))"
