// All drawing uses the same logical coordinates as the game's hit areas.
const sprites = {};
for (const name of ["orbit", "meteor", "chip", "amethyst"]) {
  const image = new Image();
  image.src = new URL("../art/" + name + ".png", import.meta.url).href;
  sprites[name] = image;
}
const ink = "#070922", white = "#fffdf9", cyan = "#79f8ff", gold = "#ffdb65";
const modeNames = ["", "Complex", "Speed", "Mixed"];
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function frame(ctx, x, y, w, h, cut, color) {
  rect(ctx, x + cut, y, w - 2 * cut, h, color);
  rect(ctx, x, y + cut, w, h - 2 * cut, color);
}

function text(ctx, label, x, y, size, color = white, maxWidth = 2000, pixel = true) {
  const str = String(label);
  ctx.font = pixel ? size + "px Orbit, monospace" : "bold " + size + "px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const measure = ctx.measureText(str);
  const offset = (measure.actualBoundingBoxAscent - measure.actualBoundingBoxDescent) / 2;
  ctx.fillStyle = color;
  ctx.fillText(str, Math.round(x), Math.round(y + offset), maxWidth);
}

function image(ctx, sprite, x, y, w, h) {
  if (sprite.naturalWidth) ctx.drawImage(sprite, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function panel(ctx, box, active, label, size, small = false) {
  const {x, y, width: w, height: h} = box;
  const t = Math.max(1, Math.round(Math.min(h, w) / 28));
  const cut = Math.max(2, Math.round(Math.min(w,h) * .11));
  const center = x + w / 2;
  frame(ctx, x, y, w, h, cut, active ? cyan : small ? "#606798" : "#5767ad");
  frame(ctx, x+t, y+t, w-2*t, h-2*t, cut, active ? "#2386bd" : "#111434");
  frame(ctx, x+t, y+t, w-2*t, h-4*t, cut, active ? "#5ce9fa" : small ? "#232751" : "#292f64");
  rect(ctx,x+cut+t,y+t,w-2*cut-2*t,t,active ? "#efffff" : "#7887c6");
  if (!small) {
    const bolt = Math.max(2,t);
    for (const sx of [x+cut+t,x+w-cut-t-bolt]) {
      for (const sy of [y+cut,y+h-cut-bolt]) rect(ctx,sx,sy,bolt,bolt,active ? "#208aa6" : "#59639a");
    }
  }
  text(ctx,label,center,y+h*.48,size,active ? ink : white,w*.85);
}

function lanes(ctx, layout, lane) {
  const {gameArea:a, laneHeight:h,mobile} = layout;
  rect(ctx,0,0,layout.width,layout.height,ink);
  image(ctx,sprites.orbit,0,0,layout.width,layout.height);
  rect(ctx,0,0,layout.width,layout.height,"#06092398");
  const unit = mobile ? 1 : 2;
  for (let i=0;i<4;i++) {
    const y=a.y+i*h, lit = lane === i+1;
    rect(ctx,0,y,a.width,h,lit ? "#143c62b3" : i%2 ? "#0c0e32cd" : "#17183dcc");
    rect(ctx,0,y,a.width,unit,lit ? "#4497ba" : "#454779");
    for (let j=1;j<16;j++) {
      rect(ctx,a.width*j/16,y,unit*2,unit*(j%4 ? 2 : 4),lit ? "#5ebcd4" : "#484a78");
    }
    for (let j=0;j<3;j++) {
      const sz=Math.round(h*.045);
      for(let t=-2;t<=2;t++) {
        rect(ctx,a.width-h*.48+j*sz*2+Math.abs(t)*sz*.65,y+h/2+t*sz,sz,sz,
          lit ? ["#88faff","#4db8e0","#377da9"][j] : "#41446f");
      }
    }
    rect(ctx,a.width-2*unit,y+unit*3,unit*2,h-unit*6,lit ? cyan : "#737cae");
  }
  rect(ctx,0,a.y+a.height-unit,a.width,unit,"#464d7c");
  rect(ctx,a.width,0,layout.width-a.width,layout.height,"#0c0f2dd9");
}

function status(ctx, l, game) {
  const w = l.gameArea.width;
  const mode = modeNames[game.mode].toUpperCase();
  const data = [
    ["SCORE", game.totalScore, gold],["LEVEL",game.level,cyan],
    ["LIVES",game.lives,"#ff8198"],["COMBO",game.combo,"#d6a4ff"]
  ];
  if (!l.mobile) {
    text(ctx,mode+" MODE",186,36,31,cyan,330);
    for(let i=0;i<10;i++)rect(ctx,398+i*39,32,32,9,i<game.level ? gold : "#41456a");
    data.forEach(([label,value,color],i)=>{
      const x = 8+i*243;
      text(ctx,label,x+56,684,20,color,91);
      text(ctx,value,x+169,684,35,white,118);
      if (i>0) rect(ctx,x,672,2,24,"#464673");
    });
    text(ctx,"FACTORS",1102,37,21,"#b9c4fa");
  } else {
    const h = l.statusArea.height;
    const avail = l.undoButton.x-4;
    const short = avail<540;
    text(ctx,mode,avail*.1,h/2,Math.min(h*.53,avail*.037),cyan,avail*.19);
    data.forEach(([label,value,color],i)=>{
      const x = avail*(.32+i*.195);
      if (short) {
        text(ctx,label,x,h*.25,Math.max(9,h*.34),color,avail*.175);
        text(ctx,value,x,h*.72,h*.51,white,avail*.175);
      } else {
        text(ctx,label,x-avail*.036,h/2,h*.36,color,avail*.108);
        text(ctx,value,x+avail*.055,h/2,h*.46,white,avail*.078);
      }
    });
  }
  for(const b of l.selectorButtons){
    panel(ctx,b,game.catchNumber===b.number,b.label.toUpperCase(),
      b.number===1 ? Math.min(b.width*.148,b.height*.53) : Math.min(b.width*.53,b.height*.65));
  }
  panel(ctx,l.deleteButton,game.deleteHover,"DELETE",l.deleteButton.height*.47,true);
  panel(ctx,l.undoButton,game.undoPressed,"X",l.undoButton.height*.56,true);
}

// Draw the exhaust behind the opaque number face. Its length follows speed.
function plume(ctx, x, y, radius, speed, time) {
  const unit = Math.max(1, Math.round(radius / 13));
  const length = radius * Math.min(2, 1.06 + speed * .16);
  for (let row = -6; row <= 6; row++) {
    const wave = Math.sin(time*.012 + row * 3.8) * .11;
    const reach = length * (1.1 - Math.abs(row)*.1 + wave);
    const base = x - radius*.6;
    const top = y + row*unit;
    rect(ctx,base-reach,top,reach,unit,"#e84c412e");
    rect(ctx,base-reach*.72,top,reach*.72,unit,"#ff612a4a");
    rect(ctx,base-reach*.48,top,reach*.48,unit,"#ff924985");
    if (row % 3 === 0) rect(ctx,base-reach*.9,top,unit*2,unit,"#ffc35caa");
  }
  for(let i=0;i<8;i++){
    const t = (time*.0018+i*.371)%1;
    const dy = Math.sin(21*i)*radius*(.60+t*.34);
    const px = x-radius*(.68+t*1.9);
    rect(ctx,px,y+dy,unit*(1+t),unit,t<.45?"#ffb947":"#ff714665");
  }
}

function meteor(ctx, circle, layout, game, time) {
  const r=layout.circleRadius;
  const x=layout.gameArea.x+circle.place, y=game.laneCenter(layout,circle.lane);
  const special = circle.grothendieck;

  if (special) {
    const pulse = 1.3+.2*Math.sin(time*.006);
    const glow = ctx.createRadialGradient(x,y,r*.5,x,y,r*pulse);
    glow.addColorStop(0,"#ffcc78");glow.addColorStop(1,"#f946ac00");
    rect(ctx,x-2*r,y-2*r,4*r,4*r,glow);
  }
  if (circle.speed>0 && !special) plume(ctx,x,y,r,circle.speed,time);
  image(ctx,special?sprites.amethyst:sprites.meteor,x-r,y-r,r*2,r*2);
  const digits=String(circle.number).length;
  const size = r * [0,1.11, .95, .75, .62][digits];
  const center = Math.max(r*.71,x);
  text(ctx,circle.number,center,y,size,white,1.40*r,r>=34 || digits<=2);
}

function square(ctx, s, layout, game, time) {
  const x=layout.gameArea.x+s.place, y=game.laneCenter(layout,s.lane),r=layout.squareHalf;
  const prime=s.number===1,w=prime?r*3.2:r*2,unit=Math.max(1,Math.round(r*.10));
  for(let j=-1;j<=1;j++){
    const length=r*(1.04-Math.abs(j)*.34+.13*Math.cos(time*.021+j));
    rect(ctx,x+w*.46,y+unit*(j*3-1),length,2*unit,"#42a8ff8a");
    rect(ctx,x+w*.46,y+unit*j*3,length*.75,unit,cyan);
  }
  image(ctx,sprites.chip,x-w/2,y-r,w,2*r);
  if(prime){
    text(ctx,"IS",x,y-r*.29,r*.54,cyan,w*.53);
    text(ctx,"PRIME",x,y+r*.23,r*.66,white,w*.71);
  } else text(ctx,s.number,x,y,r*1.05,white,w*.65);
}

// Use the existing event clocks so the animation never changes game timing.
function burst(ctx, x, y, radius, progress, count) {
  if (reduceMotion.matches || progress>=1) return;
  ctx.save();
  ctx.globalAlpha = 1-progress;
  for(let i=0;i<count;i++){
    const angle = i*2*Math.PI/count;
    const dist = radius*(.9+(1-(1-progress)**3)*(.55+.4*Math.sin(i*81)));
    const pixel = Math.max(2, Math.floor(radius*.075*(1-progress*.8)));
    rect(ctx,x+Math.cos(angle)*dist,y+Math.sin(angle)*dist,pixel,pixel,
      [gold,"#ff866d","#fff4c3",cyan][i%4]);
  }
  ctx.restore();
}

function message(ctx, l, content, y) {
  const [title, detail] = content.split("\n");
  const a=l.gameArea, x=a.width/2;
  const size = Math.min(l.laneHeight*.5, a.width*.086);
  const width=Math.min(a.width*.94,size*(detail?12:5)), h=size*(detail?2.38:1.55);
  const color=title==="Miss!"?"#ff8294":gold;
  frame(ctx,x-width/2,y-h/2,width,h,size*.18,color);
  frame(ctx,x-width/2+2,y-h/2+2,width-4,h-4,size*.18,ink);
  text(ctx,title.toUpperCase(),x,y-(detail?size*.44:0),size*.82,color,width*.93);
  if(detail)text(ctx,detail,x,y+size*.44,size*.62,white,width*.91,false);
}

export function render(game) {
  const ctx=game.ctx,l=game.getLayout(),a=l.gameArea;
  const time=reduceMotion.matches?0:game.lastTimestamp;
  ctx.imageSmoothingEnabled=false;
  lanes(ctx,l,game.lane);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0,a.y,a.width,a.height);
  ctx.clip();
  const event = game.grothendieck;
  if (event?.phase === "blast") {
    const target = event.trigger;
    burst(ctx,target.place,game.laneCenter(l,target.lane),l.circleRadius*2,(event.timer%1.1)/1.1,32);
  }
  for (const c of game.circles) {
    if (!c.grothendieck) meteor(ctx,c,l,game,time);
  }
  for (const s of game.squares) square(ctx,s,l,game,time);
  // Keep 57 visible above the triggering block during the special sequence.
  if (event && event.phase !== "right") meteor(ctx,event.trigger,l,game,time);
  for(const point of game.scores){
    const size=l.laneHeight*.21;
    if (!event) burst(ctx,point.x,point.y+l.circleRadius*.75,l.circleRadius,(1-point.life)*2.6,14);
    ctx.globalAlpha=Math.min(1,point.life*2);
    const x=Math.max(size*1.25,Math.min(point.x,a.width-size*1.25));
    const y=Math.max(size*.55+a.y,point.y);
    text(ctx,"+"+point.number,x+1,y+2,size,ink);
    text(ctx,"+"+point.number,x,y,size,gold);
    ctx.globalAlpha=1;
  }
  ctx.restore();
  status(ctx,l,game);
  if(game.countdown>0)message(ctx,l,"Ready",game.laneCenter(l,2));
  else if(game.messageTimer>0 && game.message)message(ctx,l,game.message,a.y+a.height/2);
}

