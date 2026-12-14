// 新增素材：从 Blender 4.3 建模实验里提炼出来的四条。
// 主体文件 assets.js 负责内置老素材 + 用户登记，这里只追加新零件。

export const EXTRA_ASSETS = [
  {
    id: 'turbofan',
    cat: 'model',
    title: '涡扇发动机：Lathe 旋转体 + 实例化扭转叶片',
    blurb:
      '一条 (半径, 轴向) 轮廓绕轴转成机匣和燃烧室；一片 8 点翼型截面沿展向扭转的叶片，' +
      '用 InstancedMesh 绕一圈。五段模块各自成组，拉滑杆就能拆开。',
    tags: ['three.js', '飞机', '发动机', 'lathe', '建模'],
    source: 'Blender 4.3 建模实验（2026-12）',
    code: `var C = {
  shell: 0x9AA6B4, blade: 0x7E8FA3, comp: 0x93A1B1, hub: 0x4E5864,
  dark: 0x232830, brass: 0xA86E2E, turbine: 0x8C6A48, glow: 0xFF7A22
};

function makeMat(color, o) {
  return new THREE.MeshStandardMaterial(Object.assign({
    color: color, roughness: 0.36, metalness: 0.75
  }, o || {}));
}

var mShell = makeMat(C.shell, { metalness: .62, roughness: .32, side: THREE.DoubleSide });
var mHub   = makeMat(C.hub,   { metalness: .82, roughness: .34, side: THREE.DoubleSide });
var mDark  = makeMat(C.dark,  { metalness: .82, roughness: .34, side: THREE.DoubleSide });
var mBrass = makeMat(C.brass, { metalness: .62, roughness: .32, side: THREE.DoubleSide });
var mGlow  = makeMat(C.glow,  { emissive: 0xFF5A12, emissiveIntensity: 1.0, metalness: 0, roughness: .5, side: THREE.DoubleSide });
var mBlade = makeMat(C.blade, { metalness: .88, roughness: .22 });
var mComp  = makeMat(C.comp,  { metalness: .88, roughness: .20 });
var mTurb  = makeMat(C.turbine, { metalness: .82, roughness: .28 });

function lathe(profile, material) {
  var pts = profile.map(function (p) { return new THREE.Vector2(p[0], p[1]); });
  var g = new THREE.LatheGeometry(pts, 72);
  var mesh = new THREE.Mesh(g, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function bladeGeo(r0, r1, c0, c1, t0, t1, sweep, twistDeg, stations) {
  var sec = [[.50, 0], [.32, .50], [.08, .58], [-.22, .42],
             [-.50, 0], [-.22, -.30], [.08, -.52], [.32, -.45]];
  var n = sec.length, pos = [], idx = [];
  function lerp(a, b, t) { return a + (b - a) * t; }

  for (var i = 0; i <= stations; i++) {
    var t = i / stations;
    var r = lerp(r0, r1, t), chord = lerp(c0, c1, t), thick = lerp(t0, t1, t);
    var yo = sweep * t * t;
    var tw = twistDeg * t * Math.PI / 180;
    var ct = Math.cos(tw), st = Math.sin(tw);
    for (var k = 0; k < n; k++) {
      var y = sec[k][0] * chord, z = sec[k][1] * thick;
      pos.push(r, y * ct - z * st + yo, y * st + z * ct);
    }
  }
  for (var s = 0; s < stations; s++) {
    var a = s * n, b = (s + 1) * n;
    for (var k2 = 0; k2 < n; k2++) {
      var k3 = (k2 + 1) % n;
      idx.push(a + k2, a + k3, b + k3, a + k2, b + k3, b + k2);
    }
  }
  var cRoot = pos.length / 3;
  pos.push(r0, 0, 0);
  for (var k4 = 0; k4 < n; k4++) idx.push(cRoot, (k4 + 1) % n, k4);
  var cTip = pos.length / 3;
  pos.push(r1, 0, 0);
  var base = stations * n;
  for (var k5 = 0; k5 < n; k5++) idx.push(cTip, base + k5, base + (k5 + 1) % n);

  var g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function addRow(group, geo, material, count, y, phase) {
  var im = new THREE.InstancedMesh(geo, material, count);
  var m = new THREE.Matrix4();
  for (var k = 0; k < count; k++) {
    var a = (phase || 0) + k / count * Math.PI * 2;
    m.makeRotationY(-a);
    m.setPosition(0, y, 0);
    im.setMatrixAt(k, m);
  }
  im.castShadow = true;
  im.receiveShadow = true;
  group.add(im);
  return im;
}

function makeTurbofan() {
  var root = new THREE.Group();
  function mod(name) {
    var g = new THREE.Group();
    g.name = name;
    root.add(g);
    return g;
  }

  var fan = mod('fan');
  fan.add(lathe([[0, -1.98], [.035, -1.92], [.08, -1.80], [.14, -1.62],
                 [.19, -1.45], [.23, -1.30], [0, -1.30]], mHub));
  fan.add(lathe([[0, -1.36], [.25, -1.36], [.25, -1.08], [0, -1.08]], mHub));
  addRow(fan, bladeGeo(.225, .735, .30, .34, .034, .012, .12, 24, 10), mBlade, 20, -1.22, 0);

  var cowl = new THREE.Group();
  root.add(cowl);
  cowl.add(lathe([[.78, -2.04], [.82, -2.08], [.90, -2.06], [.945, -2.00],
                  [.955, -1.90], [.955, -1.35], [.90, -1.30], [.82, -1.30],
                  [.78, -1.35], [.78, -2.04]], mShell));
  cowl.add(lathe([[.955, -2.00], [.985, -1.96], [.985, -1.88], [.955, -1.86]], mBrass));

  var comp = mod('compressor');
  comp.add(lathe([[0, -.50], [.245, -.50], [.235, -.20], [.210, .20],
                  [.180, .60], [.160, .95], [0, .95]], mHub));
  var compRows = [
    [-.12, .62, 26, .30, .16, .045, .012, 28],
    [.28, .555, 32, .28, .15, .042, .011, 34],
    [.68, .49, 38, .26, .14, .038, .010, 40]
  ];
  for (var i = 0; i < compRows.length; i++) {
    var q = compRows[i];
    addRow(comp, bladeGeo(.205, q[1], q[3], q[4], q[5], q[6], .05, q[7], 8),
           mComp, q[2], q[0], .11 * i);
    if (i < 2) {
      comp.add(lathe([[.19, q[0] + .15], [.235, q[0] + .15],
                      [.23, q[0] + .21], [.185, q[0] + .21]], mDark));
    }
  }

  var comb = mod('combustor');
  comb.add(lathe([[.30, 1.20], [.40, 1.15], [.50, 1.20], [.53, 1.38],
                  [.505, 1.58], [.43, 1.66], [.33, 1.63], [.295, 1.46],
                  [.30, 1.20]], mBrass));
  comb.add(lathe([[.535, 1.33], [.545, 1.34], [.545, 1.42], [.535, 1.43]], mGlow));

  var nozzleGeo = new THREE.CylinderGeometry(.024, .024, .12, 12);
  var nozzleIM = new THREE.InstancedMesh(nozzleGeo, mDark, 16);
  var capGeo = new THREE.SphereGeometry(.03, 12, 8);
  var capIM = new THREE.InstancedMesh(capGeo, mBrass, 16);
  var up = new THREE.Vector3(0, 1, 0);
  for (var n = 0; n < 16; n++) {
    var ang = n / 16 * Math.PI * 2;
    var radial = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang));
    var quat = new THREE.Quaternion().setFromUnitVectors(up, radial);
    var m4 = new THREE.Matrix4();
    m4.compose(new THREE.Vector3(.585 * Math.cos(ang), 1.26, .585 * Math.sin(ang)), quat, new THREE.Vector3(1, 1, 1));
    nozzleIM.setMatrixAt(n, m4);
    m4.compose(new THREE.Vector3(.65 * Math.cos(ang), 1.26, .65 * Math.sin(ang)), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
    capIM.setMatrixAt(n, m4);
  }
  nozzleIM.castShadow = capIM.castShadow = true;
  comb.add(nozzleIM, capIM);

  var turb = mod('turbine');
  turb.add(lathe([[0, 1.78], [.185, 1.78], [.20, 2.0], [.20, 2.4],
                  [.18, 2.62], [0, 2.62]], mDark));
  var turbRows = [
    [1.88, .43, 32, 28],
    [2.18, .51, 36, 34],
    [2.48, .58, 40, 38]
  ];
  for (var j = 0; j < turbRows.length; j++) {
    var u = turbRows[j];
    addRow(turb, bladeGeo(.185, u[1], .14, .18, .036, .016, .05, u[3], 8),
           mTurb, u[2], u[0], .23 * j);
  }

  var noz = mod('nozzle');
  noz.add(lathe([[.60, 2.75], [.625, 2.78], [.575, 2.98], [.50, 3.30],
                 [.465, 3.46], [.435, 3.46], [.47, 3.28], [.54, 2.98],
                 [.585, 2.78], [.60, 2.75]], mShell));
  noz.add(lathe([[0, 3.72], [.045, 3.58], [.095, 3.40], [.145, 3.18],
                 [.185, 2.95], [.20, 2.78], [0, 2.78]], mDark));

  var shaft = new THREE.Group();
  root.add(shaft);
  shaft.add(lathe([[0, -1.35], [.065, -1.35], [.065, 2.75], [0, 2.75]], mDark));

  root.rotation.x = -Math.PI / 2;   // lay the engine down; local Y axis -> world -Z

  var OFFSETS = { fan: -.65, compressor: .10, combustor: .55, turbine: 1.05, nozzle: 1.55 };
  function setExplode(t) {
    Object.keys(OFFSETS).forEach(function (id) {
      root.getObjectByName(id).position.y = OFFSETS[id] * t;
    });
    cowl.visible = t < .04;
    shaft.visible = t < .04;
  }
  return { root: root, setExplode: setExplode, modules: OFFSETS };
}`,
    notes: [
      '所有 Lathe 轮廓都是 [半径, y] 两个数，轴是局部 Y；放进场景前把整组 root.rotation.x 转 -π/2 躺下。',
      '叶片：8 点翼型截面从翼根到翼尖分 8~10 段，厚度按 t 收薄、沿轴线后掠、绕径向轴扭转（风扇 24° → 涡轮 38°）。',
      '224 片叶片（风扇 20、压气机 26+32+38、涡轮 32+36+40）全部走 InstancedMesh，几何只有几份。',
      '实测浏览器渲染：总装 23 draw calls / 46,002 三角形；拆解态隐藏机匣和轴后 20 / 43,842（含地面与阴影）。',
      '机匣是闭合 lathe 环（内壁 + 外壁 + 前后缘），不是实心圆柱；闭合轮廓省掉了「圆柱里面看不见」的问题。',
      '拆解态要隐藏机匣和轴（cowl / shaft），否则内部压气机和燃烧室会被挡住；总装态则保留。',
    ],
    pitfalls: [
      'LatheGeometry 绕 Y 轴，轮廓点写 (x=半径, y=轴向)；别写成 (x=轴向, y=半径)，否则整台机器会横过来。',
      '机匣别做太长：第一版包到压气机后面，总装图里风扇叶片几乎全被挡住；缩到只包进气口才看清是「风扇」。',
      'Lathe 的开口薄壳（进气唇、燃烧室发光环）用 side: THREE.DoubleSide，省得被单面剔除后凭空消失。',
      '材质如果全是一个灰白色会糊成一块：机匣、叶片、轮毂、燃烧室（黄铜）、涡轮（青铜）分五档，模块边界才读得出来。',
    ],
    starter: `/3dppt 我要做一台可拆解的涡扇发动机，用素材「涡扇发动机：Lathe 旋转体 + 实例化扭转叶片」。

【参数】
模块：风扇 / 压气机 / 燃烧室 / 涡轮 / 尾喷管
轴向长度：
外观：金属银 + 黄铜燃烧室 + 青铜涡轮

按素材里的 makeTurbofan 搭，注意：
1. Lathe 轮廓是 [半径, y]，轴在局部 Y
2. 叶片用 8 点翼型截面 + InstancedMesh 绕一圈
3. 五个模块各挂一个 Group，拆解改 Group.position.y
4. 总装保留机匣和轴，拆解时隐藏
5. 整组 root.rotation.x = -Math.PI/2 躺下`,
  },

  {
    id: 'blender-headless',
    cat: 'model',
    title: 'Blender 4.3 无界面建模：轮廓旋转 + 实例叶片 → GLB',
    blurb:
      '用 bpy 在后台把参考模型建出来、渲总装和拆解两张图、导出 GLB。' +
      '先在 Blender 里验证比例和拆解感，再把同样的轮廓和叶片参数翻译成 Three.js。',
    tags: ['blender', 'bpy', '建模', 'glb', '工作流'],
    source: 'Blender 4.3.2 实测（2026-12）',
    code: `"""Procedural turbofan engine for the 3dppt asset lab.

Run: blender --background --factory-startup --python turbofan.py
Builds 5 exploded modules, renders assembled + exploded, saves .blend and .glb.
"""
import bpy
import bmesh
import math
import os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
RES_X, RES_Y = 1600, 900

bpy.ops.wm.read_factory_settings(use_empty=True)

# ---------------------------------------------------------------- materials
def mat(name, color, metallic=0.0, roughness=0.5):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1.0)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = roughness
    return m


M_SHELL = mat("Shell satin", (0.74, 0.77, 0.80), 0.65, 0.32)
M_BLADE = mat("Fan blade", (0.55, 0.61, 0.67), 0.90, 0.22)
M_COMP = mat("Compressor blade", (0.78, 0.80, 0.82), 0.92, 0.20)
M_HUB = mat("Hub", (0.36, 0.38, 0.41), 0.85, 0.32)
M_DARK = mat("Dark metal", (0.10, 0.11, 0.12), 0.80, 0.34)
M_BRASS = mat("Brass", (0.78, 0.52, 0.22), 0.75, 0.30)
M_TURB = mat("Turbine bronze", (0.45, 0.36, 0.28), 0.88, 0.28)
M_GLOW = mat("Glow", (0.95, 0.36, 0.06), 0.0, 0.5)
M_GROUND = mat("Ground", (0.88, 0.89, 0.91), 0.0, 0.85)

for n in ("Shell satin", "Fan blade", "Compressor blade", "Hub", "Dark metal", "Brass", "Turbine bronze"):
    m = bpy.data.materials[n]
    m.use_backface_culling = False

# ---------------------------------------------------------------- helpers
def new_mesh_obj(name, verts, faces, material, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.validate()
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    me.materials.append(material)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob


def lathe(name, profile, material, segments=72, smooth=True, parent=None):
    """Revolve a (radius, y) profile around the engine axis Y."""
    verts, rings = [], []
    for r, y in profile:
        if r < 1e-6:
            rings.append(("center", len(verts)))
            verts.append((0.0, y, 0.0))
        else:
            ids = []
            for k in range(segments):
                a = 2.0 * math.pi * k / segments
                ids.append(len(verts))
                verts.append((r * math.cos(a), y, r * math.sin(a)))
            rings.append(("ring", ids))

    faces = []
    for i in range(len(profile) - 1):
        a, ra = rings[i]
        b, rb = rings[i + 1]
        if a == "ring" and b == "ring":
            for k in range(segments):
                k2 = (k + 1) % segments
                faces.append((ra[k], ra[k2], rb[k2], rb[k]))
        elif a == "center" and b == "ring":
            for k in range(segments):
                k2 = (k + 1) % segments
                faces.append((ra, rb[k2], rb[k]))
        elif a == "ring" and b == "center":
            for k in range(segments):
                k2 = (k + 1) % segments
                faces.append((ra[k], ra[k2], rb))

    ob = new_mesh_obj(name, verts, faces, material, smooth)
    if parent:
        ob.parent = parent
    return ob


def blade_mesh(name, r_root, r_tip, chord_root, chord_tip, thick_root, thick_tip,
               sweep, twist_deg, material, stations=8):
    """Airfoil blade with twist around its radial span; radial = +X, axis = Y."""
    section = [
        (0.50, 0.00), (0.32, 0.50), (0.08, 0.58), (-0.22, 0.42),
        (-0.50, 0.00), (-0.22, -0.30), (0.08, -0.52), (0.32, -0.45),
    ]
    n = len(section)
    verts, faces = [], []
    for i in range(stations + 1):
        t = i / stations
        r = r_root + (r_tip - r_root) * t
        chord = chord_root + (chord_tip - chord_root) * t
        thick = thick_root + (thick_tip - thick_root) * t
        yoff = sweep * t * t
        tw = math.radians(twist_deg * t)
        ct, st = math.cos(tw), math.sin(tw)
        for fy, fz in section:
            y = fy * chord
            z = fz * thick
            y2 = y * ct - z * st
            z2 = y * st + z * ct
            verts.append((r, y2 + yoff, z2))

    for i in range(stations):
        a, b = i * n, (i + 1) * n
        for k in range(n):
            k2 = (k + 1) % n
            faces.append((a + k, a + k2, b + k2, b + k))

    c0 = len(verts)
    verts.append((r_root, 0.0, 0.0))
    for k in range(n):
        faces.append((c0, (k + 1) % n, k))
    c1 = len(verts)
    verts.append((r_tip, 0.0, 0.0))
    base = stations * n
    for k in range(n):
        faces.append((c1, base + k, base + (k + 1) % n))

    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.validate()
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(material)
    return me


def blade_row(module, mesh, count, y, phase=0.0, name="blade"):
    objs = []
    for k in range(count):
        ob = bpy.data.objects.new(f"{name}_{k:02d}", mesh)
        bpy.context.collection.objects.link(ob)
        a = phase + 2.0 * math.pi * k / count
        ob.rotation_euler = (0.0, -a, 0.0)
        ob.location = (0.0, y, 0.0)
        ob.parent = module
        objs.append(ob)
    return objs


def empty(name):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.25
    bpy.context.collection.objects.link(e)
    return e


# ---------------------------------------------------------------- scene setup
scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE_NEXT"
scene.render.resolution_x = RES_X
scene.render.resolution_y = RES_Y
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.film_transparent = False
try:
    scene.eevee.taa_render_samples = 96
except Exception:
    pass
try:
    scene.eevee.use_raytracing = True
except Exception:
    pass

world = bpy.data.worlds.new("Studio")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs[0].default_value = (0.93, 0.94, 0.96, 1.0)
bg.inputs[1].default_value = 0.55

try:
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
except Exception as exc:
    print("view settings:", exc)

# ---------------------------------------------------------------- modules
mod_fan = empty("MOD_Fan")
mod_comp = empty("MOD_Compressor")
mod_comb = empty("MOD_Combustor")
mod_turb = empty("MOD_Turbine")
mod_noz = empty("MOD_Nozzle")
mod_case = empty("MOD_FanCase")
mod_shaft = empty("MOD_Shaft")

# --- fan module
lathe("Spinner", [
    (0.00, -1.98), (0.035, -1.92), (0.08, -1.80), (0.14, -1.62),
    (0.19, -1.45), (0.23, -1.30), (0.00, -1.30),
], M_HUB, parent=mod_fan)
lathe("FanHub", [
    (0.00, -1.36), (0.25, -1.36), (0.25, -1.08), (0.00, -1.08),
], M_HUB, parent=mod_fan)

fan_mesh = blade_mesh("FanBlade", 0.225, 0.735, 0.30, 0.34, 0.034, 0.012,
                      0.12, 24.0, M_BLADE, stations=10)
blade_row(mod_fan, fan_mesh, 20, -1.22, name="fan")

# --- fan case (only assembled view)
lathe("FanCase", [
    (0.78, -2.04), (0.82, -2.08), (0.90, -2.06), (0.945, -2.00),
    (0.955, -1.90), (0.955, -1.35), (0.90, -1.30), (0.82, -1.30),
    (0.78, -1.35), (0.78, -2.04),
], M_SHELL, parent=mod_case)
lathe("FanLip", [
    (0.955, -2.00), (0.985, -1.96), (0.985, -1.88), (0.955, -1.86),
], M_BRASS, parent=mod_case)

# --- compressor
lathe("CompHub", [
    (0.00, -0.50), (0.245, -0.50), (0.235, -0.20), (0.210, 0.20),
    (0.180, 0.60), (0.160, 0.95), (0.00, 0.95),
], M_HUB, parent=mod_comp)

comp_rows = [
    (-0.12, 0.62, 26, 0.30, 0.16, 0.045, 0.012, 28.0, 0.05),
    (0.28, 0.555, 32, 0.28, 0.15, 0.042, 0.011, 34.0, 0.05),
    (0.68, 0.49, 38, 0.26, 0.14, 0.038, 0.010, 40.0, 0.05),
]
for i, (y, tip, cnt, ch0, ch1, th0, th1, tw, sw) in enumerate(comp_rows):
    me = blade_mesh(f"CompBlade{i}", 0.205, tip, ch0, ch1, th0, th1, sw, tw, M_COMP, 8)
    blade_row(mod_comp, me, cnt, y, phase=0.11 * i, name=f"comp{i}")
    # spacer band between rows
    if i < 2:
        lathe(f"CompSpacer{i}", [
            (0.19, y + 0.15), (0.235, y + 0.15), (0.23, y + 0.21), (0.185, y + 0.21),
        ], M_DARK, parent=mod_comp)

# --- combustor
lathe("CombChamber", [
    (0.300, 1.20), (0.400, 1.15), (0.500, 1.20), (0.530, 1.38),
    (0.505, 1.58), (0.430, 1.66), (0.330, 1.63), (0.295, 1.46),
    (0.300, 1.20),
], M_BRASS, parent=mod_comb)
lathe("CombGlowRing", [
    (0.535, 1.33), (0.545, 1.34), (0.545, 1.42), (0.535, 1.43),
], M_GLOW, parent=mod_comb)

# fuel injectors around the front of the combustor
for k in range(16):
    a = 2.0 * math.pi * k / 16
    rr = 0.585
    loc = (rr * math.cos(a), 1.26, rr * math.sin(a))
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.024, depth=0.12, location=loc,
                                        rotation=(0.0, math.pi / 2 - a, 0.0))
    ob = bpy.context.object
    ob.name = f"FuelNozzle_{k:02d}"
    ob.data.materials.append(M_DARK)
    ob.parent = mod_comb
    # small cap at the outer end
    loc2 = (0.65 * math.cos(a), 1.26, 0.65 * math.sin(a))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.03, location=loc2)
    cap = bpy.context.object
    cap.name = f"FuelCap_{k:02d}"
    cap.data.materials.append(M_BRASS)
    cap.parent = mod_comb

# --- turbine
lathe("TurbHub", [
    (0.00, 1.78), (0.185, 1.78), (0.200, 2.00), (0.200, 2.40),
    (0.180, 2.62), (0.00, 2.62),
], M_DARK, parent=mod_turb)

turb_rows = [
    (1.88, 0.43, 32, 28.0),
    (2.18, 0.51, 36, 34.0),
    (2.48, 0.58, 40, 38.0),
]
for i, (y, tip, cnt, tw) in enumerate(turb_rows):
    me = blade_mesh(f"TurbBlade{i}", 0.185, tip, 0.14, 0.18, 0.036, 0.016, 0.05, tw, M_TURB, 8)
    blade_row(mod_turb, me, cnt, y, phase=0.23 * i, name=f"turb{i}")

# --- nozzle
lathe("NozzleShell", [
    (0.600, 2.75), (0.625, 2.78), (0.575, 2.98), (0.500, 3.30),
    (0.465, 3.46), (0.435, 3.46), (0.470, 3.28), (0.540, 2.98),
    (0.585, 2.78), (0.600, 2.75),
], M_SHELL, parent=mod_noz)
lathe("ExhaustPlug", [
    (0.000, 3.72), (0.045, 3.58), (0.095, 3.40), (0.145, 3.18),
    (0.185, 2.95), (0.200, 2.78), (0.000, 2.78),
], M_DARK, parent=mod_noz)

# --- shaft (assembled only)
lathe("Shaft", [
    (0.000, -1.35), (0.065, -1.35), (0.065, 2.75), (0.000, 2.75),
], M_DARK, parent=mod_shaft)

# ---------------------------------------------------------------- ground / lights / camera
bpy.ops.mesh.primitive_plane_add(size=40, location=(0.0, 0.5, -1.15))
ground = bpy.context.object
ground.name = "Ground"
ground.data.materials.append(M_GROUND)

def area_light(name, loc, energy, size, color=(1, 1, 1)):
    bpy.ops.object.light_add(type="AREA", location=loc)
    ob = bpy.context.object
    ob.name = name
    ob.data.energy = energy
    ob.data.shape = "DISK"
    ob.data.size = size
    ob.data.color = color
    direction = Vector((0.0, 0.8, 0.0)) - ob.location
    ob.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return ob

area_light("Key", (5.0, -5.5, 6.0), 1100, 5.0, (1.0, 0.98, 0.95))
area_light("Fill", (-6.0, -2.0, 3.5), 550, 6.0, (0.82, 0.90, 1.0))
area_light("Rim", (-1.5, 6.5, 5.0), 900, 4.0, (0.95, 0.97, 1.0))
area_light("Front", (0.0, -8.0, 2.0), 300, 4.0, (1.0, 1.0, 1.0))

bpy.ops.object.camera_add()
cam = bpy.context.object
cam.name = "Camera"
cam.data.lens = 58.0
scene.camera = cam


def visible_bbox():
    pts = []
    for ob in bpy.context.scene.objects:
        if ob.type != "MESH" or ob.hide_render or ob.name == "Ground":
            continue
        for c in ob.bound_box:
            pts.append(ob.matrix_world @ Vector(c))
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def fit_camera(direction_from_target, margin=1.12):
    bpy.context.view_layer.update()
    lo, hi = visible_bbox()
    center = (lo + hi) * 0.5
    view_dir = (-direction_from_target).normalized()          # camera -> target
    right = view_dir.cross(Vector((0, 0, 1))).normalized()
    up = right.cross(view_dir).normalized()
    w, h = 0.0, 0.0
    for x in (lo.x, hi.x):
        for y in (lo.y, hi.y):
            for z in (lo.z, hi.z):
                rel = Vector((x, y, z)) - center
                w = max(w, abs(rel.dot(right)) * 2.0)
                h = max(h, abs(rel.dot(up)) * 2.0)
    aspect = RES_X / RES_Y
    hfov = 2.0 * math.atan(math.tan(cam.data.angle * 0.5))
    # camera.data.angle is the horizontal FOV for a landscape frame
    t = math.tan(hfov * 0.5)
    dist_w = (w * 0.5) / t
    dist_h = (h * 0.5) / (t / aspect)
    dist = max(dist_w, dist_h) * margin + 0.6
    cam.location = center + direction_from_target.normalized() * dist
    cam.rotation_euler = view_dir.to_track_quat("-Z", "Y").to_euler()
    print(f"fit: bbox {lo} .. {hi} center {center} size {hi-lo} dist {dist:.2f}")


def export_glb(path):
    bpy.ops.object.select_all(action="DESELECT")
    for ob in bpy.context.scene.objects:
        if ob.type == "MESH" and ob.name != "Ground":
            ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True,
                              export_apply=True)
    print("GLB_EXPORTED", path)


DIRECTION = Vector((0.62, -0.72, 0.34)).normalized()

# assembled render
fit_camera(DIRECTION)
scene.render.filepath = os.path.join(HERE, "turbofan_assembled.png")
bpy.ops.render.render(write_still=True)
export_glb(os.path.join(HERE, "turbofan_assembled.glb"))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "turbofan.blend"))

# exploded render
mod_case.hide_render = True
mod_shaft.hide_render = True
for ob in mod_case.children_recursive:
    ob.hide_render = True
for ob in mod_shaft.children_recursive:
    ob.hide_render = True
EXPLODE = {mod_fan: -0.65, mod_comp: 0.10, mod_comb: 0.55, mod_turb: 1.05, mod_noz: 1.55}
for m, off in EXPLODE.items():
    m.location.y = off
fit_camera(DIRECTION, margin=1.08)
scene.render.filepath = os.path.join(HERE, "turbofan_exploded.png")
bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "turbofan_exploded.blend"))

mesh_objects = [o for o in bpy.context.scene.objects if o.type == "MESH" and o.name != "Ground"]
unique_meshes = {o.data.name for o in mesh_objects}
tris = 0
for me in {o.data for o in mesh_objects}:
    me.calc_loop_triangles()
    tris += len(me.loop_triangles)
print(f"STATS mesh_objects={len(mesh_objects)} unique_meshes={len(unique_meshes)} triangles={tris}")
print("STATS fan_blades=20 compressor=26+32+38 turbine=32+36+40")
print("DONE")`,
    notes: [
      '命令：blender --background --factory-startup --python turbofan.py。路径带空格时用引号把可执行文件路径包住。',
      'Blender 4.3.2 实测：EEVEE Next 可以在无界面模式渲染；第一次 480×270 的小图用了 19 秒（着色器编译），之后 1600×900 / 96 samples 约 4 秒一张。',
      '结构：每个模块一个 Empty（MOD_Fan / MOD_Compressor / MOD_Combustor / MOD_Turbine / MOD_Nozzle），子物体 parent 到 Empty；拆解只改 Empty.location.y。Three.js 端一一对应成 Group。',
      '模型统计：269 个 mesh 对象、52 份唯一网格、13,216 个唯一网格三角面；224 片叶片里风扇 20、压气机 26+32+38、涡轮 32+36+40。',
      '渲染完先按总装态导出 GLB；拆解态留给 Three.js 的 Group 位移，不要烘进模型。导出前 select_all DESELECT 再选 mesh，地面排除。',
      '相机取景按 bbox 8 角在 right / up 轴上的投影反推距离；16:9 下宽度用 camera.data.angle，高度还要再除 aspect，否则会切边。',
    ],
    pitfalls: [
      'read_factory_settings(use_empty=True) 会清掉场景和已经创建的材质；材质一定要在这句之后建，否则脚本跑到一半引用全废。',
      'from_pydata 出来的网格法线方向由顶点顺序决定；lathe 和叶片都要再走一遍 bmesh remove_doubles + recalc_face_normals，否则薄壳会从反面黑掉。',
      '隐藏机匣和传动轴只改 hide_render（不要 hide_viewport / 取消 link）；拆解图就是靠把这两个设为 True 才露出内部。',
      '导出 GLB 时别把地面一起导出去：use_selection=True 并且排除 Ground，GLB 里就只有发动机。',
    ],
    starter: `/3dppt 我要先用 Blender 在后台建一个可拆解的参考模型，再用 Three.js 做演示页。

【我要建的】
（涡扇发动机 / 卫星 / 机械臂 / 其他）

按素材里的做法：
1. 先跑 Blender 脚本，渲总装 + 拆解两张图
2. 检查模块比例和拆解间隙
3. 把轮廓和叶片参数翻成 Three.js 的 Lathe + InstancedMesh`,
  },

  {
    id: 'explode-slider',
    cat: 'interaction',
    title: '拆解滑杆：模块沿轴平移 + 外壳在拆解时隐藏',
    blurb:
      '五个模块各自是一个 Group，改 group.position 就是拆解；滑杆过阈值隐藏机匣和传动轴，' +
      '内部才看得见。相机按拆完的包围盒重新取景，模型不会出画。',
    tags: ['three.js', '拆解', '滑杆', '交互'],
    source: '涡扇发动机实验（2026-12）',
    code: `var OFFSETS = { fan: -0.65, compressor: 0.10, combustor: 0.55, turbine: 1.05, nozzle: 1.55 };
var cowl, shaft;                        // 机匣、传动轴：只在总装态显示

function setExplode(t){
  Object.keys(OFFSETS).forEach(function(id){
    var g = root.getObjectByName(id);
    g.position.y = OFFSETS[id] * t;     // ★ 位移加在模块 Group 上，不是零件上
  });
  cowl.visible = shaft.visible = t < 0.04;

  // ★ 拆开后包围盒变长（5.7 → 7.9 单位），必须重新取景
  fitCamera();                          // 见素材「相机取景：按包围盒真实投影算距离」
  renderer.render(scene, camera);
}

slider.addEventListener('input', function(){ setExplode(+slider.value); });
setExplode(0);`,
    notes: [
      '滑杆值 t 直接乘位移量：0 = 总装，1 = 最大拆解；不需要为每个状态记相机位置。',
      '五个模块的偏移量 (-0.65, 0.10, 0.55, 1.05, 1.55) 沿发动机轴向分布，拆完总长从 5.7 变 7.9 单位。',
      't < 0.04 直接隐藏机匣和轴，简单可靠；想更顺滑可以把外壳材质设为透明，按 t 调 opacity。',
      '同轴机器（发动机 / 镜头 / 电池组）沿一条轴拆；非共轴模块各自沿装配方向走，不要全部朝一个方向。',
      '位移都挂在 root 的局部 Y 轴上；root 已经整体转倒，所以看起来是沿世界 Z 拆，逻辑不用改。',
    ],
    pitfalls: [
      '机匣不隐藏就会挡住内部（压气机叶片全在机匣里）；拆解态必须把 cowl / shaft 设为不可见。',
      '别把位移直接加到每个零件上：之后要做「单模块聚焦」「隐藏外壳」「重置」都要逐个对象扫；在模块 Group 上改一行就够。',
      '拆完不改相机，末端会出画；每次 setExplode 后按新的 Box3 重算取景距离。',
      '如果页面里的 root 是旋转过的，位移仍然写局部 Y；别按世界轴去改——整组一转，拆解方向就散了。',
    ],
    starter: `/3dppt 我要给这个 3D 场景加一个拆解滑杆。

【模块】
（列出模块名和数量）

按素材里的做法：
1. 每个模块一个 Group，位置沿装配轴偏移
2. 滑杆 0→1，position = offset × t
3. 拆解时隐藏外壳和轴
4. 每次改完重算包围盒并取景`,
  },

  {
    id: 'blender-axis-y-up',
    cat: 'pitfall',
    title: 'Blender 的 Y 轴不是 Three.js 的 Y 轴',
    blurb:
      'Blender 里 Z 朝上、Y 是纵深；Three.js 里 Y 朝上。把 Blender 里轴沿 Y 的发动机直接抄进 Three.js，整台机器会站起来。',
    tags: ['blender', 'three.js', '坐标轴', '踩坑'],
    source: '涡扇发动机实验（2026-12）',
    code: `// Blender：发动机轴 = Y，Z 朝上（横放的发动机）
// Three.js：Y 朝上 → 直接照抄坐标，整台机器会竖起来

var root = new THREE.Group();
// ... 零件按 Blender 的 (x, y, z) 建 ...

root.rotation.x = -Math.PI / 2;   // ★ 整组转倒：局部 Y → 世界 -Z

// 模块位移仍然写 g.position.y（局部轴），旋转后自动沿世界 Z 移动。
// 相机 / 包围盒用世界坐标，root 转倒后 Box3 自动算对。

// 如果是 Blender 导出 GLB、Three.js 用 GLTFLoader 加载：
// glTF 导出器已经按 +Y up 约定转过了，不要再手动转一次。`,
    notes: [
      'Blender 是右手系、+Z 为 up；Three.js 也是右手系，但 +Y 为 up。手写坐标移植要自己转，GLB / glTF 导入链会自动转。',
      '别改每个零件的坐标（旋转后拆解方向、材质坐标、相机都得跟着改）；在根 Group 上转一次，局部坐标保持原样。',
      '遮挡、包围盒、取景都在世界坐标里计算；root.rotation 之后 Box3.setFromObject 会自动吃掉旋转。',
      '如果在 Blender 里把模型改成 Y-up 再导出 GLB，导出器还会按约定再转一次——Blender 里保持 Z-up。',
    ],
    pitfalls: [
      '直接照抄 Blender 坐标，发动机在 Three.js 里是竖着的，拆解位移也会跑到竖直方向；先转 root 再调相机省事得多。',
      '不要为了绕开这个问题把输入轮廓的 r/y 对调（Lathe 会横过来或法线翻面）；轴向用整组旋转解决。',
    ],
    starter: `/3dppt 我要把 Blender 里建好的模型坐标搬进 Three.js。

【模型】
（Blender 里轴沿哪个方向、up 是哪个轴）

按素材里的做法：
1. Blender 保持 Z-up
2. 移植时整个 root 绕 X 转 -π/2
3. 拆解位移、相机取景仍用局部轴 + 世界包围盒
4. 走 GLB 的话交给 GLTFLoader，不要再转`,
  },
]
