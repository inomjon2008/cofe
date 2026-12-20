import fs from 'node:fs'
const images=Object.fromEntries(fs.readdirSync('public/images').filter(x=>/^(hot[0-9]|cake[0-7]|4|6|plain|logo)[.]webp$/.test(x)).map(x=>['/'+x,fs.readFileSync('public/images/'+x,'base64')]))
// Render all cups with the same site emblem, including basket thumbnails.
const cups=[[249,261,171,186],[232,261,172,186],[249,256,172,186],[233,256,173,186],[245,262,166,178],[240,262,166,178],[235,262,166,178],[245,262,166,178],[240,262,166,178],[235,262,166,178],[1396,450,234,252]]
cups.forEach(([x,y,w,h],i)=>{
 const hero=i===10,base=hero?'plain':'hot'+i
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${hero?'1983 793':'480 480'}">
 <image width="100%" height="100%" xlink:href="data:image/webp;base64,${images['/'+base+'.webp']}"/>
 <clipPath id="seal"><ellipse cx="${x}" cy="${y}" rx="${w/2}" ry="${h/2}"/></clipPath>
 <image clip-path="url(#seal)" x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" preserveAspectRatio="none" xlink:href="data:image/webp;base64,${images['/logo.webp']}"/>
 </svg>`
 images['/'+base+'.svg']=Buffer.from(svg).toString('base64')
 })
export default images
