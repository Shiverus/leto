extends SceneTree
# Проверка двора 0.5. Не использует сохранение игрока.
const GAME = preload("res://scenes/main.tscn")
var g
var errors := 0
var passes := 0

func _init():
	call_deferred("run")

func check(condition, title):
	if not condition:
		errors += 1
		printerr("FAIL  ",title)
	else:
		passes += 1
		print("PASS  ",title)

func obj(id):
	return g.location.get_node("Objects/"+id)

func frames(n: int):
	for i in n:
		await physics_frame

func press(k: int):
	var e = InputEventKey.new()
	e.physical_keycode = k
	e.pressed = true
	g._unhandled_key_input(e)

func place(x,y,d):
	g.player.position = Vector2(x,y)
	g.player.facing = d

func grouped(door):
	var a = 0
	var b = 0
	var c = 0
	var d = 0
	for thing in g.props:
		if thing.kind not in ["bin","bench"]:
			continue
		var p = thing.position - door.position
		if door.number<=13:
			p.y += 25
			if absf(p.y)>70 or absf(p.x)>88:
				continue
			if thing.kind=="bench":
				if not (thing.footprint.x>thing.footprint.y and absf(p.x)<=38):
					return false
				if p.y<0: a+=1
				else: b+=1
			else:
				if absf(p.x)<60:
					return false
				if p.y<0: c+=1
				else: d+=1
		else:
			if absf(p.x)>54 or absf(p.y)>72:
				continue
			if thing.kind=="bench":
				if not (thing.footprint.y>thing.footprint.x and p.y>=-12):
					return false
				if p.x<0: a+=1
				else: b+=1
			else:
				if p.y>-44:
					return false
				if p.x<0: c+=1
				else: d+=1
	return a==1 and b==1 and c==1 and d==1

func check_resident(id,x,y,d):
	var person = obj(id)
	place(x,y,d)
	var near = g.actions.closest()==person
	press(KEY_Z)
	var speaks = g.mode=="dialog" and g.pages[0][0]==person.caption and g.pages[0][1]==person.description
	check(near and speaks and not g.actions.active and not person.description.is_empty(),person.caption+" at "+str(person.position))
	press(KEY_ESCAPE)

func test_game(id):
	var item = obj(id)
	place(item.position.x,item.position.y+15,"u")
	press(KEY_Z)
	await frames(12)
	check(g.actions.active==item and g.player.ride_kind==item.kind and g.player.ride_time>0,"play "+id)
	press(KEY_Z)
	check(not g.actions.active and g.is_free(g.player.position) and g.player.ride_kind=="","dismount "+id)

func test_arch():
	var gate = obj("gate")
	g.state.flags.arch = true
	place(1660,355,"u")
	await frames(2)
	check(g.mode=="play" and not g.arch.retreating,"walking on ring is safe")
	Input.action_press("up")
	await frames(39)
	var first = g.player.position
	check(g.arch.retreating and g.mode=="dialog" and g.pages.size()==1 and g.pages[0][0]=="Ваня" and g.pages[0][1].contains("страшно"),"speaks on approach, including old save")
	press(KEY_Z)
	await frames(15)
	check(g.player.position.y>first.y and g.player.position.y<first.y+42 and g.player.facing=="u","visible step back while facing arch")
	await frames(30)
	check(not g.arch.retreating and g.player.position.y>=first.y+41 and g.state.map=="yard" and g.pending.is_empty(),"stays in yard after retreat")
	var stop = g.player.position
	press(KEY_ENTER)
	await frames(78)
	check(g.mode=="play" and g.player.position==stop and not g.arch.retreating,"holding forward does not retrigger")
	Input.action_release("up")
	await frames(3)
	Input.action_press("run")
	Input.action_press("up")
	await frames(23)
	Input.action_release("up")
	Input.action_release("run")
	check(g.mode=="dialog" and g.arch.retreating,"second attempt at running speed")
	await frames(44)
	press(KEY_ESCAPE)
	await frames(2)
	place(1660,gate.position.y+26,"u")
	press(KEY_Z)
	check(g.arch.retreating and g.mode=="dialog","Z at arch")
	await frames(42)
	press(KEY_Z)
	check(g.mode=="play" and g.player.position.y>gate.position.y+65,"free to move after manual interaction")
	place(1595,289,"r")
	Input.action_press("right")
	await frames(18)
	Input.action_release("right")
	check(g.arch.retreating and g.pages.size()==1,"side approach to arch")
	await frames(40)
	press(KEY_ESCAPE)
	place(1736,299,"u")
	Input.action_press("up")
	await frames(44)
	Input.action_release("up")
	check(g.player.position.y>=263 and g.mode=="play","no bypass at northeast corner")

func run():
	g = GAME.instantiate()
	g.preview = "yard"
	root.add_child(g)
	await frames(3)
	var sides = 0
	for door in g.props:
		if door.kind=="entry" and door.number>=6:
			sides += 1
			check(grouped(door) and mini(door.texture.get_width(),door.texture.get_height())<=9,"threshold and two bench/bin pairs "+str(door.number))
	check(sides==13,"eight lateral and five south entries")
	check_resident("bench20",111,287,"l")
	check_resident("bench_east1",153,287,"r")
	check_resident("bench23",397,287,"l")
	check_resident("pram",333,330,"u")
	for id in ["pullups","arch_climber","dome"]:
		await test_game(id)
	var loft = obj("loft")
	place(loft.position.x,loft.position.y+16,"u")
	await frames(3)
	press(KEY_Z)
	var pigeons = 0
	for bird in g.ground.flock:
		if bird.get("home")==loft and bird.start==g.time:
			pigeons+=1
	check(pigeons==4,"four pigeons take flight")
	await test_arch()
	g.queue_free()
	await frames(3)
	print("Neighbors: ",passes," passed, ",errors," errors")
	quit(1 if errors else 0)
