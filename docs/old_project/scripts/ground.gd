extends Node2D
# Тени вычисляются из текущих координат предметов. В фоне их нет.
const BLADES = preload("res://scripts/grass.gd").PATCHES
const ART = preload("res://scripts/art.gd").SPRITES
const FLOCK = [Vector2(539,338),Vector2(565,333),Vector2(828,313),Vector2(924,560),Vector2(224,922),Vector2(661,1238),Vector2(1014,983),Vector2(395,323),Vector2(1209,768),Vector2(664,776),Vector2(648,789),Vector2(737,480)]
var game
var flock := []
var landmarks := []
var trees := []
var shade: Texture2D

func _ready():
	if game.state.map != "yard":
		return
	for i in FLOCK.size():
		flock.append({"point":FLOCK[i],"start":-10.0,"dir":1 if i%2 else -1})
	var shadow = Image.create(152,88,false,Image.FORMAT_RGBA8)
	var rng = RandomNumberGenerator.new()
	rng.seed = 291
	for i in 45:
		var center = Vector2i(rng.randi_range(20,132),rng.randi_range(11,76))
		if (Vector2(center)-Vector2(76,44)).length()>55:
			continue
		for j in 25:
			var p = center+Vector2i(rng.randi_range(-13,13),rng.randi_range(-7,7))
			var radius = rng.randi_range(1,5)
			for y in range(-2,3):
				for x in range(-radius+absi(y),radius+1-absi(y)):
					var a = p+Vector2i(x,y)
					shadow.set_pixelv(a,shadow.get_pixelv(a).blend(Color("1f2a461d")))
	shade = ImageTexture.create_from_image(shadow)
	for obj in game.props:
		if obj.kind in ["loft","gate"]:
			landmarks.append(obj)
		if obj.kind=="tree":
			trees.append(obj)
		elif obj.kind=="loft":
			for delta in [Vector2(-47,19),Vector2(-27,43),Vector2(31,36),Vector2(58,12)]:
				flock.append({"point":obj.position+delta,"start":-10.0,"dir":signi(delta.x),"home":obj})

func scatter(loft):
	for bird in flock:
		if bird.get("home")==loft:
			bird.start = game.time
			bird.dir = 1 if bird.point.x>loft.position.x else -1

func _process(_dt):
	for bird in flock:
		if game.time-bird.start>=7.0 and bird.point.distance_to(game.player.position)<(15 if bird.has("home") else 38):
			bird.start = game.time
			bird.dir = -1 if bird.point.x<game.player.position.x else 1
	if game.state.map in ["yard","dream"]:
		queue_redraw()

func _draw():
	var t = game.time
	if game.state.map=="dream":
		draw_rect(Rect2(0,0,512,288),Color("292150b5"))
		var portal = get_parent().get_node_or_null("Objects/wake")
		if portal:
			var pos = portal.position-Vector2(0,9)
			for j in 4:
				draw_arc(pos,12+j*3+sin(t*3)*2,0,TAU,32,Color(0.45,1,0.99,0.69-j*0.14),1.0)
		return
	if game.state.map!="yard":
		return
	var view = Rect2(game.camera.position,Vector2(512,288))
	var near = view.grow(130)
	for obj in game.props:
		if not near.has_point(obj.position) or obj.kind in ["entry","gate","flowers","tyres"]:
			continue
		var p = obj.position
		if obj.kind=="tree":
			draw_line(p,p+Vector2(88,42),Color("282d3a37"),9)
			draw_texture(shade,p+Vector2(5,-7))
		elif obj.kind in ["swing","slide","bars","linen","pullups","arch_climber","dome"]:
			var v = Vector2(obj.footprint.x*0.5-7,0)
			for d in [-v,v]:
				draw_line(p+d,p+d+Vector2(41,19),Color("40283939"),4)
			draw_line(p-v+Vector2(41,19),p+v+Vector2(41,19),Color("40283939"),4)
		var size = Vector2(minf(88,obj.footprint.x+7),clampf(obj.footprint.y,6,18))
		if obj.kind in ["arch_climber","dome","pullups"]:
			p.y -= obj.footprint.y/2.0
			size.x = obj.footprint.x
			size.y = obj.footprint.y
		if obj.kind in ["bench","neighbor"] and obj.footprint.y>30:
			p.y-=14
			size = Vector2(29,39)
		if obj.kind=="loft":
			size = Vector2(124,23)
		if obj.kind=="cellar":
			size = Vector2(221,25)
		if obj.cleared:
			size *= 0.5
		draw_set_transform(p+Vector2(5,-2),0,size)
		draw_circle(Vector2.ZERO,0.5,Color("2a233c49"))
	draw_set_transform(Vector2.ZERO)
	for pair in BLADES:
		var p = Vector2(pair[0],pair[1])
		if not view.has_point(p):
			continue
		var wind = sin(t*2.73+p.y*0.05-p.x*0.036)
		var lean = roundi(wind + sin(t*1.1-p.x*0.019))
		for j in [-1,0,1]:
			var h = 3+int(p.x+p.y+j*2)%5
			var tip = p+Vector2(j*3+lean,-h)
			draw_line(p+Vector2(j*2,0),tip,Color("719734"))
			draw_rect(Rect2(tip,Vector2(2,1)),Color("ece964" if wind>0.4 else "baca49"))
	for pair in game.state.drawings:
		var p = Vector2(pair[0],pair[1])
		draw_circle(p,4,Color("fbe693"))
		for n in 8:
			draw_rect(Rect2(p+(Vector2.from_angle(n*PI/4)*8).round(),Vector2(2,2)),Color("ffe795"))
	for bird in flock:
		if t-bird.start>=7.0:
			draw_rect(Rect2(bird.point-Vector2(6,2),Vector2(13,3)),Color("38304466"))
			draw_texture(ART["birdR0" if bird.dir>0 else "bird0"],bird.point-Vector2(12,22))
