call yarn install
call yarn run clean
call yarn run build
cd dist
start http://localhost:8000/vhf-index.html
call python -m http.server 8000
pause
