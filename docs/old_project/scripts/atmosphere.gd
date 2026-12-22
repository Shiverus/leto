extends Node2D
const BIRDS = preload("res://scripts/art.gd").SPRITES

var game
var particles := []
var glow_texture: Texture2D
var t := 0.0
var view: Rect2
var trees := []

func _ready():
	var grad = Gradient.new()
	grad.colors = PackedColorArray([Color("ffe182"),Color("ff9e3f00")])
	glow_texture = GradientTexture2D.new()
	glow_texture.width = 128
	glow_texture.height = 128
	glow_texture.gradient = grad
	glow_texture.fill = GradientTexture2D.FILL_RADIAL
	glow_texture.fill_from = Vector2(0.5,0.5)
	glow_texture.fill_to = Vector2(1,0.5)
	for obj in game.props:
		if obj.kind=="tree":
			trees.append(obj)

func tick(dt):
	t = game.time
	view = Rect2(game.camera.position,Vector2(512,288))
	for i in range(particles.size()-1,-1,-1):
		var part = particles[i]
		part.pos += part.speed*dt
		part.speed.y += 145*dt
		part.life -= dt
		if part.life<0:
			particles.remove_at(i)
	queue_redraw()

func burst(point: Vector2, tint := Color.TRANSPARENT):
	for i in 17:
		var color = Color(["ffdc61","8bcc40","396b44","d4e852"][i%4]) if tint.a==0 else tint
		particles.append({"pos":point-Vector2(0,10),"speed":Vector2(randf_range(-47,47),randf_range(-92,-12)),"life":randf_range(0.35,0.68),"color":color})

func glow(p: Vector2, r: float, opacity: float):
	draw_texture_rect(glow_texture,Rect2(p-Vector2.ONE*r,Vector2.ONE*r*2),false,Color(1,1,1,opacity))

func sparkle(p: Vector2, size: int):
	draw_rect(Rect2(p-Vector2(size,0),Vector2(size*2+1,1)),Color("ffe88bbc"))
	draw_rect(Rect2(p-Vector2(0,size),Vector2(1,size*2+1)),Color("fffbbace"))
	draw_rect(Rect2(p,Vector2.ONE),Color.WHITE)

func ray(p: Vector2, w: float, h: float, dx: float, strength: float, spread: float):
	var points = PackedVector2Array([p,p+Vector2(w,0),p+Vector2(w+dx+spread,h),p+Vector2(dx,h)])
	var c = Color(1,0.90,0.51,strength)
	var b = Color(1,0.73,0.32,0)
	draw_polygon(points,PackedColorArray([c,c,b,b]))

func window(p: Vector2, w: float, h: float, dx: float):
	if not view.grow(300).has_point(p):
		return
	var power = 0.34+0.026*cos(t*0.82)
	glow(p+Vector2(w*0.5,18),w*1.56,power)
	for j in 3:
		var point = p+Vector2(w*j/3.0,0)
		ray(point,w/3.0-3,h,dx+j*6,power,9)
		ray(point+Vector2(w/3.0-5,0),2,h,dx+j*6,power,3)
	for j in 54:
		var v = fmod(j*0.863+t*0.029,1)
		var u = fmod(j*0.3716,1)
		var pos = p+Vector2(u*w+sin(j+t*0.68)*5+v*dx,v*h)
		var l = 0.5+0.5*sin(t*1.75+j*13)
		if l>0.36:
			draw_rect(Rect2(pos.round(),Vector2(2 if l>0.94 else 1,1)),Color(1,0.97,0.60,0.83*l*(1-v*0.66)))

func _draw():
	if game.state.map=="yard":
		exterior()
	elif game.state.map=="dream":
		glow(Vector2(60,160),119,0.26)
		for i in 92:
			var p = Vector2(i*197%512+sin(t+i)*6,i*127%283+cos(t*0.4+i)*9)
			if sin(i+t*2)>0.58:
				sparkle(p.round(),i%2+1)
	else:
		interior()
	for part in particles:
		draw_rect(Rect2(part.pos.round(),Vector2(3,2)),part.color)

func flying_pigeons():
	# Во время полёта птицы проходят перед голубятней и кронами деревьев.
	for bird in game.ground.flock:
		var elapsed = t-bird.start
		if elapsed<0 or elapsed>=7:
			continue
		var flight = sin(PI*elapsed/7)
		var spread = 145+int(bird.point.x)%85
		var p = bird.point+Vector2(bird.dir*spread,-154.0)*flight
		p.y += flight*9*sin(6*elapsed+bird.point.x)
		var dir = bird.dir if elapsed<=3.5 else -bird.dir
		var frame = 1+int(t*10+bird.point.x)%2
		draw_texture(BIRDS[("birdR" if dir>0 else "bird")+str(frame)],p.round()-Vector2(12,22))

func exterior():
	flying_pigeons()
	var area = view.grow(60)
	for obj in trees:
		var base = obj.position+Vector2(75,35)
		if not area.has_point(base):
			continue
		for i in 35:
			var a = i*2.399
			var r = sqrt(i)*8
			var pos = base+Vector2(r*cos(a)+sin(t*1.8+i)*4,r*0.56*sin(a)+cos(t*1.35+i)*2)
			var light = sin(i+t*1.4+base.x)
			var c = Color(1,0.89,0.44,0.06+light*0.16) if light>0 else Color(0.11,0.19,0.23,-light*0.12)
			draw_rect(Rect2(pos.round(),Vector2(7,2)),c)
			draw_rect(Rect2(pos.round()+Vector2(2,-1),Vector2(4,4)),c)
	for i in 190:
		var phase = fmod(t*0.12+i*0.618,1)
		var s = i*57.3+t*1.3
		var p = Vector2(100+(i*761)%1510+phase*95+sin(s)*14,225+i*377%1349+phase*115+sin(s*1.84)*5).round()
		if view.has_point(p):
			draw_rect(Rect2(p+Vector2(4,8),Vector2(4,1)),Color("4c412323"))
			draw_rect(Rect2(p,Vector2(3,2)),Color(["9aae36","deb337","f5d346","70a439"][i%4]))
			draw_rect(Rect2(p+Vector2(roundi(2*sin(s*3)),-1),Vector2(2,1)),Color("ebe765"))
	for i in 140:
		var p = Vector2(105+i*193%1592,272+i*239%1399)
		var k = sin(t*2.65+i*1.77)
		if k>0.87 and view.has_point(p):
			sparkle(p,2 if k>0.972 else 1)
	for i in 44:
		var u = t*(0.5+i%3*0.15)
		var p = Vector2(238+i*367%1320+cos(u)*23,389+i*571%1170+sin(u*1.4)*12).round()
		if view.has_point(p):
			var w = 3 if sin(t*14+i)>0 else 1
			draw_rect(Rect2(p-Vector2(w,1),Vector2(2*w+1,2)),Color(["fff4c1","ff922d","fffebe"][i%3]))
			draw_rect(Rect2(p,Vector2(1,3)),Color("874331"))
	var shift = sin(t*0.38)*9
	glow(view.position+Vector2(88+shift,-37),225,0.23)
	for n in [18,61,73,324]:
		ray(view.position+Vector2(n+shift,0),27,288,156,0.072,63)

func interior():
	draw_rect(view,Color("40162a14"))
	if game.state.map.begins_with("floor"):
		window(Vector2(192,23),127,248,48)
		for x in [89,423]:
			glow(Vector2(x,247),91,0.44+0.03*cos(t*1.2))
		if game.state.map=="floor1":
			glow(Vector2(301,271),70,0.35)
	else:
		window(Vector2(445,30),95,285,-113)
		window(Vector2(666,31),90,226,28)
		window(Vector2(144,28),53,211,-65)
		window(Vector2(754,281),91,205,47)
		glow(Vector2(383,236),147,0.12)
		glow(Vector2(221,474),125,0.22)
		for obj in game.props:
			if obj.kind=="tv" and obj.switched:
				glow(obj.position-Vector2(0,44),78,0.24+0.04*cos(t*7))
			if obj.kind=="lamp":
				glow(obj.position-Vector2(7,54),54,0.25)
			if obj.kind=="china" and sin(t*2)>0.85:
				sparkle(obj.position-Vector2(26,60),2)
		var swing = roundi(sin(t*3.2)*3)
		draw_rect(Rect2(780,62,9,12),Color("47303b"))
		draw_line(Vector2(784,63),Vector2(784+swing,70),Color("ffd59b"))
		draw_rect(Rect2(782+swing,69,4,4),Color("efb550"))
