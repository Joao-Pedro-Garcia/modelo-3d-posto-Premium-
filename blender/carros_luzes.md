# Faróis e lanternas dos carros prontos (Sketchfab)

`blender -b -P blender/carros_orto.py -- src/assets/sketchfab/carro_N.glb saida/cN` gera vistas
ortográficas de frente e de trás (2,4 m de lado, 400 px/m, centro = lateral 0 e altura 1,0 m).
Sobre elas foi desenhada uma grade de 10 cm e lidos o centro de cada farol e lanterna:
altura e afastamento lateral, que estão na tabela `LUZES` de `src/builders/vehicles.js`.
A profundidade (x) é achada no navegador por um raio que vem de fora até a lataria.
Medida a olho na grade: erro de ±3 cm.
