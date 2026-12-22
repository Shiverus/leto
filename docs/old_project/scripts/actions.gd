extends RefCounted

const DB = preload("res://data/catalog.gd")
const DIR = preload("res://scripts/player.gd").DIR
var game
var active
var duration := 0.0
var elapsed := 0.0
var origin: Vector2
var destination: Vector2
var rebound = null
var pending_score := 0

func _init(session):
	game = session

func closest():
	if game.roof.current:
		return game.roof.current
	var p = game.player.position - Vector2(0,2)
	var best = INF
	var selected = null
	for obj in game.props:
		if obj.cleared or obj.position.distance_squared_to(p) > pow(obj.footprint.length()+30,2):
			continue
		var box = obj.bounds()
		var v = p.clamp(box.position,box.end) - p
		var d = v.length()
		var dot = v.normalized().dot(DIR[game.player.facing])
		var reach = 34 if obj.kind=="gate" else 22
		if d>reach or (d>10 and dot < -0.55):
			continue
		var score = d - dot*7
		if obj.name == &"sofacat" and absf(obj.position.x-p.x)<17:
			score -= 5
		if obj.kind=="nettle" and d<=16:
			score -= 6
		if score < best:
			best = score
			selected = obj
	return selected

func use(obj):
	if not obj or obj.cleared:
		return
	if obj==game.roof.current:
		game.say("На крыше","Отсюда видно весь двор! Спущусь обратно по скату слева.")
		return
	if game.events.trigger("use",obj):
		return
	var s = game.state
	var key = game.key(obj)
	if obj.target_map != "":
		game.travel(obj.target_map,obj.target_spawn)
		return
	match obj.kind:
		"gate":
			game.arch.begin(obj)
		"loft":
			game.ground.scatter(obj)
			game.tip("Ух, вся стая поднялась!")
		"pullups": start(obj,3.3)
		"arch_climber","dome": start(obj,3.0)
		"wake":
			if game.preview == "dream":
				game.preview = "yard"
				game.start_session()
			else:
				game.travel("yard","Start")
		"fold","tv":
			if obj.kind == "fold" and not obj.switched:
				var future = Rect2(obj.position-Vector2(54,obj.footprint.y),Vector2(108,obj.footprint.y))
				if future.intersects(Rect2(game.player.position-Vector2(5,4),Vector2(10,5))):
					game.say("Стол-книжка","Надо встать спереди или сзади. Сбоку крышка упрётся мне в коленки.")
					return
			obj.switch_state(not obj.switched)
			s.switched[key] = obj.switched
			if obj.kind == "tv":
				game.fx("tv")
				game.tip("Опять настроечная таблица..." if obj.switched else "В комнате снова тихо")
			else:
				game.fx("door")
		"bush":
			game.remove_plant(obj)
			var n = str(obj.name).to_int()
			if n%4 == 0:
				game.give("leaf")
				game.tip("В рюкзаке • Лист сирени")
			elif n % (6 - int(s.stats.luck)) == 1:
				s.coins += 1
				game.status()
				game.tip("В траве блестит монетка!")
				game.fx("found")
		"sofa","bed","bench":
			game.stat("energy",6)
			if game.hero.data.active:
				game.hero.restore(99,99)
			start(obj,60)
		"slide": start(obj,1.35)
		"bars":
			if not s.flags.has("bars"):
				s.flags.bars = true
				game.stat("agility",1)
				game.tip("Ловкость +1")
			start(obj,2.5)
		"swing": start(obj,9)
		"carousel": start(obj,6)
		"ball": kick(obj)
		_: game.say(obj.label(),obj.examine())

func use_item(id: String):
	if not DB.ITEMS.has(id):
		return
	var item = DB.ITEMS[id]
	var hero = game.hero
	if item.action == "":
		return
	if item.energy>0 and game.state.stats.energy>=6:
		game.tip("Силы полны • Оставлю на потом")
		return
	if item.slot != "none":
		if hero.data.equipment[item.slot] == id:
			hero.data.equipment[item.slot] = ""
		else:
			hero.equip(id,game.state.bag)
		game.fx("ok")
		game.save()
		return
	if item.health or item.mana:
		if hero.data.hp>=hero.hp_max() and hero.data.mp>=hero.mp_max():
			game.tip("Здоровье и мана полны")
			return
		hero.restore(item.health,item.mana)
		game.give(id,-1)
		game.fx("found")
		game.tip("Капля росы засветилась")
	elif item.energy>0:
		game.give(id,-1)
		game.stat("energy",item.energy)
		game.fx("found")
		game.tip("Сил прибавилось!")
	else:
		game.mode = "play"
		game.events.trigger("item",null,id)
	if game.mode == "menu":
		game.mode = "play"
	game.save()

func start(obj, seconds: float):
	active = obj
	elapsed = 0.0
	duration = seconds
	var player = game.player
	player.moving = false
	if obj.kind != "ball":
		player.ride_kind = obj.kind
		player.ride_base = obj.position
		if obj.kind=="bench" and obj.footprint.y>30:
			player.ride_base.y -= 16
		player.z_index = 1
	game.fx("ride")

func finish():
	if not active:
		return
	if active.kind == "slide":
		var point = active.position + Vector2(42,13)
		if game.is_free(point):
			game.player.position = point
			game.player.facing = "d"
	elif active.kind == "ball":
		active.position = origin if rebound!=null else destination
		active.z_index = 0
		active.offset = Vector2(-10,-20)
	game.player.z_index = 0
	game.player.ride_kind = ""
	game.player.ride_time = 0
	active = null
	game.save()

func tick(dt):
	elapsed += dt
	game.player.ride_time = elapsed
	if active.kind == "ball":
		var u = minf(1,elapsed/duration)
		if rebound!=null:
			var f = 1-absf(2*u-1)
			active.position = origin.lerp(destination,f)
			# В момент касания центр мяча совпадает с нарисованной цифрой.
			active.offset.y = -20+f*(rebound.y-destination.y+10)-sin(PI*f)*8
			if u>=0.5-0.00001 and pending_score>0:
				game.tip("Попал в "+str(pending_score)+"!")
				game.fx("found")
				pending_score = 0
		else:
			active.position = origin.lerp(destination,u)
			active.offset.y = -20 - 24*sin(PI*u)
	if elapsed >= duration:
		finish()

func kick(obj):
	rebound = null
	pending_score = 0
	origin = obj.position
	var dir = (origin-game.player.position+Vector2(0,2)).normalized()
	if dir.is_zero_approx():
		dir = DIR[game.player.facing]
	destination = origin
	for i in 87:
		var p = destination + dir
		var scored = false
		for wall in game.roof.cellars:
			var local = p-wall.position
			if dir.y<0 and local.y<=11 and local.y>9.9 and local.x>=-22 and local.x<=36:
				# Зависимость высоты от разбега мяча до стены.
				var col = clampi(floori((local.x+22)/19.3),0,2)
				var row = clampi(2-int(i/29.0),0,2)
				pending_score = [7,8,9,6,5,4,1,2,3][row*3+col]
				destination = p
				rebound = Vector2(local.x,0)+wall.position-Vector2(0,13+17*(2-row))
				scored = true
				break
		if scored:
			break
		if not game.is_free(p,obj):
			break
		destination = p
	var end = origin if rebound!=null else destination
	game.state.balls[game.key(obj)] = [end.x,end.y]
	obj.z_index = 2
	start(obj,0.8 if rebound!=null else 0.46)
