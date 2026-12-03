// Offline Three.js ObjectLoader model. Document face is in XY, print faces +Z.
(() => {
  'use strict';

  const materials = [];
  const geometries = [];
  const children = [];

  function finish(id, colour, roughness = 0.88, metalness = 0) {
    materials.push({
      uuid: id, type: 'MeshStandardMaterial', name: id,
      color: colour, roughness, metalness, side: 2
    });
    return id;
  }

  const board = finish('ink-blue backing', 0x123853, 0.59, 0.05);
  const cutEdge = finish('cool paper edges', 0xc9d6db);
  const leaf = finish('uncoated paper', 0xe1e7e7);
  const page = finish('face stock', 0xfaf8ee);
  const fold = finish('fold reverse', 0xc5dddf, 0.85);
  const shadow = finish('printed crease shadow', 0xa8bec2);
  const navy = finish('deep blue ink', 0x173e57, 0.74);
  const teal = finish('teal ink', 0x07828a, 0.70);
  const midInk = finish('slate ink', 0x78959d);
  const hairline = finish('ledger rulings', 0xb4c7ca);

  // Vertices are collected by finish to keep each printed sheet inexpensive to draw.
  const batches = new Map();
  function triangle(material, a, b, c) {
    if (!batches.has(material)) batches.set(material, { positions: [], normals: [] });
    const { positions, normals } = batches.get(material);
    const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2];
    const vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2];
    const nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx;
    const length = Math.hypot(nx, ny, nz);
    if (length < 0.00000001) return;
    positions.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) normals.push(nx/length, ny/length, nz/length);
  }
  function quad(material, a, b, c, d) {
    triangle(material, a, b, c);
    triangle(material, a, c, d);
  }

  // Counterclockwise sheet outline. The clipped top-right corner belongs to the turned leaf.
  function outline(ear) {
    const w = 1.12, h = 1.37, radius = 0.057;
    const points = [];
    function corner(x, y, start) {
      for (let i = 0; i <= 5; i++) {
        const angle = (start + 90 * i / 5) * Math.PI / 180;
        points.push([x + radius*Math.cos(angle), y + radius*Math.sin(angle)]);
      }
    }
    corner(w-radius, -h+radius, -90);
    if (ear) points.push([w, h-0.58], [w-0.58, h]);
    else corner(w-radius, h-radius, 0);
    corner(-w+radius, h-radius, 90);
    corner(-w+radius, -h+radius, 180);
    return points;
  }
  function sheet(x, y, z, thickness, angle, face, edge, hasFold = false) {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const ring = outline(hasFold);
    function vertex([px, py], lift, inset = 0) {
      const ix = px * (1 - inset / 1.12), iy = py * (1 - inset / 1.37);
      return [x + cos*ix - sin*iy, y + sin*ix + cos*iy, z+lift];
    }
    const bevel = Math.min(0.007, thickness * 0.25);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i+1) % ring.length];
      const highA = vertex(a,thickness,bevel), highB = vertex(b,thickness,bevel);
      const rimA = vertex(a,thickness-bevel), rimB = vertex(b,thickness-bevel);
      const lowA = vertex(a,0), lowB = vertex(b,0);
      triangle(face,[x,y,z+thickness],highA,highB);
      quad(edge,rimA,rimB,highB,highA);
      quad(edge,lowA,lowB,rimB,rimA);
      triangle(edge,[x,y,z],lowB,lowA);
    }
  }

  // Offset leaves catch grazing light and expose a run of real, individually cut edges.
  sheet(-0.170, -0.140, -0.115, 0.035,  0.090, board, board);
  sheet(-0.130, -0.105, -0.075, 0.023,  0.065, cutEdge, cutEdge);
  sheet(-0.086, -0.071, -0.048, 0.024,  0.037, leaf, cutEdge);
  sheet(-0.043, -0.035, -0.017, 0.021,  0.016, leaf, cutEdge);
  sheet( 0,      0,      0.012, 0.030,  0, page, cutEdge, true);

  const print = 0.043;
  function ink(material,x,y,width,height,z = print) {
    quad(material,[x,y,z],[x+width,y,z],[x+width,y+height,z],[x,y+height,z]);
  }

  // A typeset trading form: issuing block, reference folio, particulars, ruled ledger, signature rule.
  ink(teal,-0.928,1.102,0.355,0.031);
  ink(midInk,-0.50,1.104,0.24,0.016);
  ink(navy,-0.928,0.829,1.115,0.115);
  ink(navy,-0.928,0.672,0.758,0.103);
  ink(midInk,-0.928,0.556,0.51,0.020);
  ink(midInk,-0.368,0.556,0.216,0.020);
  ink(teal,-0.928,0.413,1.84,0.018);

  function fields(x, widths) {
    ink(teal,x,0.277,0.18,0.030);
    widths.forEach((w,i) => ink(i === 0 ? navy : midInk, x, 0.181-i*0.074, w, i === 0 ? 0.035 : 0.019));
  }
  fields(-0.928,[0.66,0.71,0.44]);
  fields(0.12,[0.50,0.62,0.43]);

  ink(navy,-0.928,-0.155,1.84,0.017);
  ink(teal,-0.928,-0.120,0.28,0.031);
  ink(midInk,0.22,-0.117,0.13,0.020);
  ink(midInk,0.67,-0.117,0.24,0.020);
  const rows = [[0.79,0.20,0.23],[0.62,0.13,0.30],[0.72,0.17,0.21]];
  rows.forEach(([label,units,amount], i) => {
    const y = -0.290 - i*0.16;
    ink(midInk,-0.928,y,label,0.025);
    ink(midInk,0.38-units,y,units,0.025);
    ink(navy,0.91-amount,y,amount,0.025);
    ink(hairline,-0.928,y-0.062,1.84,0.009);
  });
  ink(teal,0.20,-0.811,0.22,0.030);
  ink(navy,0.53,-0.818,0.38,0.051);
  ink(navy,0.20,-0.864,0.71,0.010);
  ink(hairline,0.20,-0.891,0.71,0.008);
  ink(midInk,-0.928,-1.090,0.76,0.011);
  ink(teal,-0.928,-1.153,0.21,0.022);
  const bars = [2,1,3,1,2,2,1,3,1,2,1,2];
  let folioX = 0.535;
  bars.forEach((width,i) => {
    ink(i%3 === 0 ? teal : navy, folioX, -1.17, width*0.008, 0.067);
    folioX += width*0.008+0.012;
  });

  // Two faces meet at the diagonal hinge. The reverse curls up over the front of the page.
  const hingeA = [0.54,1.37], hingeB = [1.12,0.79], free = [0.576,0.818];
  triangle(shadow,[0.54,1.37,0.044],[0.556,0.782,0.044],[1.12,0.79,0.044]);
  function flapEdge(hinge,t) {
    return [
      hinge[0] + (free[0]-hinge[0])*t,
      hinge[1] + (free[1]-hinge[1])*t,
      0.045 + Math.sin(Math.PI*t*0.75)*0.117 + 0.035*t
    ];
  }
  for (let strip = 0; strip < 16; strip++) {
    const a = strip/16, b = (strip+1)/16;
    quad(fold,flapEdge(hingeB,a),flapEdge(hingeA,a),flapEdge(hingeA,b),flapEdge(hingeB,b));
  }

  for (const [material, data] of batches) {
    const geometryId = 'document-geometry-' + material;
    geometries.push({uuid: geometryId, type: 'BufferGeometry', data: {attributes: {
      position: {itemSize:3,type:'Float32Array',array:data.positions,normalized:false},
      normal: {itemSize:3,type:'Float32Array',array:data.normals,normalized:false}
    }}});
    children.push({uuid:'document-mesh-'+material,type:'Mesh',name:material,
      geometry:geometryId,material,castShadow:true,receiveShadow:true});
  }
  window.LucidDocumentModel = {
    metadata:{version:4.6,type:'Object',generator:'LUCID document model'},
    geometries, materials,
    object:{uuid:'lucid-document-model',type:'Group',name:'Document examination folio',children}
  };
})();
