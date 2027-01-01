import json, sys
w,h,tag=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]
steps=[{"tap":"#start [data-start=seyir]"},
{"js":"__sim.setScale(0.5); __run(14, 0.05); 1","png":f"/tmp/{tag}1.png"},
{"js":"document.getElementById('b-lines').click(); __run(6, 0.05); 1","png":f"/tmp/{tag}2.png"},
{"js":"document.getElementById('b-lines').click(); document.getElementById('b-menu').click(); __run(4, 0.05); document.querySelector('#menu [data-start=egitim]').click(); __run(90, 0.05); 1","png":f"/tmp/{tag}3.png"},
{"js":"__sim.s.L.halyard=1; __sim.s.L.furl=0; __sim.tutorial.goto(6); __run(14, 0.05); 1","png":f"/tmp/{tag}4.png"},
{"js":"__sim.tutorial.goto(12); __run(14, 0.05); 1","png":f"/tmp/{tag}5.png"},
{"js":"__run(230, 0.05); 1","png":f"/tmp/{tag}6.png"}]
json.dump({"dpr":2,"w":w,"h":h,"steps":steps}, open(f'/tmp/cfg_{tag}.json','w'))
