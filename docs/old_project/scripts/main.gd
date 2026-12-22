extends Node2D

const ARCH = preload("res://scripts/arch_event.gd")
const ROOFTOP = preload("res://scripts/rooftop.gd")
const SAVE = preload("res://scripts/save.gd")
const HERO = preload("res://scripts/rpg/hero.gd")
const PLAYER = preload("res://scenes/actors/player.tscn")
const ACTIONS = preload("res://scripts/actions.gd")
const EVENTS = preload("res://scripts/events.gd")
const LIGHT = preload("res://scripts/atmosphere.gd")
const GROUND = preload("res://scripts/ground.gd")
const DB = preload("res://data/catalog.gd")

@onready var camera = $Camera2D
@onready var ui = $Screen/Interface
@onready var combat = $Combat
@onready var sound = $Sound
var state: Dictionary
var preview := ""
var save_path := SAVE.PATH
var hero
var player
var location
var roof
var arch
var ground
var nearby_nettle
var light
var props := []
var obstacles := []
var actions
var events
var mode := "play"
var pages := []
var dirty := false
var stored := false
var time := 0.0
var autosave := 0.0
var transition := 0.0
var pending := []
var debug := false
var last_near := ""
var views := {}

func _ready():
	start_session()

func start_session(reset := false):
	mode = "play"
	transition = 0.0
	pending.clear()
	pages.clear()
	hero = HERO.new()
	actions = ACTIONS.new(self)
	events = EVENTS.new(self)
	state = SAVE.fresh() if reset or preview!="" else SAVE.read(save_path)
	# В версии 0.3 мяч был на старом футбольном поле.
	if state.get("yard_revision",0)<4:
		state.balls.erase("yard/ball")
		state.yard_revision = 4
	if preview!="":
		state.map = preview
	hero.data.merge(state.hero,true)
	hero.leveled_up.connect(_level)
	hero.exhausted.connect(_fall)
	ui.reset()
	var pos = Vector2(state.pos[0],state.pos[1]) if state.pos.size()==2 else Vector2.INF
	load_map(state.map,"Start",pos,state.dir,pos==Vector2.INF)
	if reset:
		save()

func _level(n):
	tip("Новый уровень • "+str(n))
	fx("found")

func _fall():
	hero.restore(hero.hp_max(),hero.mp_max())
	if roof.current:
		roof.leave()
	player.position = location.get_node("Spawns/Start").position
	combat.immunity = 2.5
	say("Отдышись","Закрой глаза, досчитай до трёх и попробуй ещё раз.")

func key(obj) -> String:
	return state.map + "/" + str(obj.name)

func load_map(id: String, spawn := "Start", point := Vector2.INF, facing := "d", entered := true):
	var path = "res://scenes/maps/"+id+".tscn"
	if not ResourceLoader.exists(path):
		push_warning("Нет карты "+id)
		if location:
			return
		id = "yard"
		path = "res://scenes/maps/yard.tscn"
		point = Vector2.INF
	# Стартовый двор также виден в редакторе главной сцены.
	var first = get_node_or_null("Yard") if not location else null
	if first and id == "yard":
		location = first
	else:
		var previous = first if first else location
		if previous:
			remove_child(previous)
			previous.queue_free()
		location = load(path).instantiate()
		add_child(location)
	state.map = id
	props.clear()
	obstacles.clear()
	for wall in location.get_node("Walls").get_children():
		var size = wall.shape.size
		obstacles.append(Rect2(wall.global_position-size*0.5,size))
	for obj in location.get_node("Objects").get_children():
		if not obj.is_in_group("props"):
			continue
		props.append(obj)
		var uid = key(obj)
		if state.cleared.has(uid):
			obj.clear()
		if state.switched.has(uid):
			obj.switch_state(state.switched[uid])
		if obj.kind=="ball":
			obj.set_meta("start",obj.position)
			if state.balls.has(uid):
				var p = state.balls[uid]
				obj.position = Vector2(p[0],p[1])
	player = PLAYER.instantiate()
	location.get_node("Objects").add_child(player)
	var marker = location.get_node_or_null("Spawns/"+spawn) if spawn!="" else null
	if not marker:
		marker = location.get_node("Spawns/Start")
	var desired = marker.position if point==Vector2.INF else point
	roof = ROOFTOP.new(self)
	arch = ARCH.new(self)
	nearby_nettle = null
	if not roof.restore(desired,state.get("roof","")):
		player.position = safe_position(desired,marker.position)
	player.facing = facing
	ground = GROUND.new()
	ground.game = self
	ground.z_index = -10
	location.add_child(ground)
	light = LIGHT.new()
	light.z_index = 10
	light.game = self
	location.add_child(light)
	combat.setup()
	follow()
	if entered:
		events.trigger("enter")

func is_free(p: Vector2, ignore = null) -> bool:
	var size = location.get_node("Ground").texture.get_size()
	if p.x<0 or p.x>size.x or p.y<0 or p.y>size.y:
		return false
	var feet = Rect2(p-Vector2(5,4),Vector2(10,5))
	for box in obstacles:
		if box.intersects(feet):
			return false
	for o in props:
		if o!=ignore and not o.walkable and not o.cleared and o.bounds().intersects(feet):
			return false
	return true

func safe_position(point: Vector2, fallback: Vector2) -> Vector2:
	if is_free(point):
		return point
	for dist in range(2,90,2):
		for i in 12:
			var v = point + (Vector2.from_angle(TAU*i/12)*dist).round()
			if is_free(v):
				return v
	return fallback

func follow():
	var end = location.get_node("Ground").texture.get_size()-Vector2(512,288)
	var offset = Vector2(256,155 if state.map=="yard" else 146)
	if state.map=="yard":
		# При подходе к высоким объектам оставляем в кадре крышу и свод арки.
		for focus in ground.landmarks:
			var rel = player.position-focus.position
			var weight = 1.0-smoothstep(65.0,182.0,absf(rel.x))
			weight *= smoothstep(-52.0,0.0,rel.y)*(1.0-smoothstep(85.0,185.0,rel.y))
			offset.y += weight*(25.0 if focus.kind=="gate" else 44.0)
	camera.position = (player.position-offset-Vector2(0,player.roof_height*0.55)).round().clamp(Vector2.ZERO,end.max(Vector2.ZERO))
	camera.force_update_scroll()

func travel(id: String, spawn := "Start", point := Vector2.INF, facing := "d"):
	pending = [id,spawn,point,facing]
	transition = 0.32
	player.moving = false
	fx("door")

func walk(axis: Vector2, sprint: bool):
	axis = arch.input_axis(axis)
	var old = player.position
	var before = int(player.steps/19)
	roof.before_walk(axis)
	player.walk(axis,sprint and state.stats.energy>0,state.stats.agility)
	roof.after_walk()
	var d = old.distance_to(player.position)
	if d <= 0.001:
		return
	if before != int(player.steps/19):
		fx("step")
	dirty = true
	state.meters += d
	if sprint and state.stats.energy>0:
		state.fatigue += d
		if state.fatigue > 700:
			state.fatigue = 0.0
			stat("energy",-1)
	if state.map.begins_with("floor") and player.position.y<158:
		var change = int(player.position.x>=256)-int(old.x>=256)
		if change:
			var f = state.map.to_int()+change
			if f>=1 and f<=5:
				load_map("floor"+str(f),"",player.position,player.facing)
				status()
				save()
			else:
				player.position.x = old.x
	arch.approach(axis,old)
	if mode=="play":
		events.trigger("step")

func _physics_process(dt):
	time += dt
	ui.tick(dt)
	if transition>0:
		transition = maxf(0.0,transition-dt)
		if transition<=0.17 and not pending.is_empty():
			var args = pending
			pending = []
			load_map.callv(args)
			status()
			save()
	elif arch.retreating:
		arch.tick(dt)
	elif mode=="play":
		if actions.active:
			actions.tick(dt)
		else:
			walk(Input.get_vector("left","right","up","down"),Input.is_action_pressed("run"))
			combat.tick(dt)
		autosave += dt
		if dirty and autosave>=2 and not actions.active:
			save()
	sound.tick(dt,state)
	follow()
	player.clock = time
	player.flash -= dt
	player.queue_redraw()
	nearby_nettle = null
	var nearest = 32.0
	for obj in props:
		if obj==roof.current:
			continue
		if absf(obj.position.x-camera.position.x-256)<440 and absf(obj.position.y-camera.position.y-144)<390:
			obj.animate(time,obj==actions.active,player.position)
			if obj.kind=="nettle" and not obj.cleared and not roof.current:
				var area = obj.bounds()
				var at = player.position-Vector2(0,2)
				var dist = at.distance_to(at.clamp(area.position,area.end))
				if dist<nearest:
					nearby_nettle = obj
					nearest = dist
	light.tick(dt)
	if debug:
		var o = actions.closest()
		if o and key(o)!=last_near:
			last_near = key(o)
			print(last_near,"  ",o.kind,"  ",o.position)
	ui.queue_redraw()

func _unhandled_key_input(e: InputEvent):
	if not e.pressed or e.echo or e.ctrl_pressed or e.meta_pressed or e.alt_pressed or transition>0:
		return
	if e.is_action("fullscreen"):
		if DisplayServer.window_get_mode()==DisplayServer.WINDOW_MODE_FULLSCREEN:
			DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED)
		else:
			DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN)
		return
	if e.is_action("inspect"):
		debug = not debug
		return
	if arch.retreating:
		return
	if mode=="dialog":
		if e.is_action("interact") or e.is_action("cancel"):
			pages.pop_front()
			if e.is_action("cancel"):
				pages.clear()
			if pages.is_empty():
				mode = "play"
				save()
			fx("ok")
		return
	if actions.active and mode=="play" and not e.is_action("help"):
		if e.is_action("interact") or e.is_action("cancel"):
			actions.finish()
		return
	if ui.handle(e):
		return
	if e.is_action("status"):
		ui.status_time = 3
	elif e.is_action("strike") or e.is_action("cast"):
		combat.activate("slash" if e.is_action("strike") else hero.data.spell)
	elif e.is_action("interact"):
		var target = actions.closest()
		if target:
			actions.use(target)
			save()

func say(title: String, text: String):
	pages.append([title,text])
	mode = "dialog"
	player.moving = false
	fx("ok")

func status():
	ui.status_time = 2.35
	dirty = true

func stat(id: String, amount: int):
	state.stats[id] = clampi(state.stats.get(id,0)+amount,0,6 if id=="energy" else 5)
	status()

func give(id: String, amount := 1):
	if not DB.ITEMS.has(id):
		push_warning("Предмет отсутствует в каталоге: "+id)
		return
	var count = state.bag.get(id,0)+amount
	if count>0:
		state.bag[id] = count
	else:
		state.bag.erase(id)
		for slot in hero.data.equipment:
			if hero.data.equipment[slot]==id:
				hero.data.equipment[slot]=""
	status()

func has_weapon() -> bool:
	var id = hero.data.equipment.get("weapon","")
	return state.bag.get(id,0)>0 and DB.ITEMS.has(id) and DB.ITEMS[id].slot=="weapon"

func remove_plant(obj):
	if obj.cleared or (obj.kind=="nettle" and not has_weapon()):
		return
	state.cleared[key(obj)] = obj.kind
	obj.clear()
	light.burst(obj.position)
	player.flash = 0.2
	fx("cut")
	dirty = true

func tip(text: String, seconds := 2.5):
	ui.toast = text
	ui.tip_time = seconds

func fx(id):
	if state.sound:
		sound.play_fx(id)

func save():
	if preview != "" or not is_instance_valid(player):
		return
	state.pos = [player.position.x,player.position.y]
	state.roof = key(roof.current) if roof and roof.current else ""
	state.dir = player.facing
	state.hero = hero.data
	stored = SAVE.write(state,save_path)
	autosave = 0.0
	dirty = not stored

func _notification(what):
	if what in [NOTIFICATION_WM_CLOSE_REQUEST,NOTIFICATION_APPLICATION_FOCUS_OUT] and is_node_ready():
		save()

func _exit_tree():
	save()
