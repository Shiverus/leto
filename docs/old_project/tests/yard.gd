extends SceneTree
# Проверка двора в исходной планировке. Только отдельное тестовое сохранение.
const GAME = preload("res://scenes/main.tscn")
const SAVE = preload("res://scripts/save.gd")
const PATH = "user://leto_yard_check.json"
var g
var errors := 0
var ground: Image
var checked := 0

func _init():
	call_deferred("run")

func check(test, label):
	if not test:
		errors += 1
		printerr("FAIL  ",label)
	else:
		print("PASS  ",label)

func press(k: int):
	var e = InputEventKey.new()
	e.physical_keycode = k
	e.pressed = true
	g._unhandled_key_input(e)

func frames(n: int):
	for i in n:
		await physics_frame

func walk(dir, ticks):
	Input.action_press(dir)
	await frames(ticks)
	Input.action_release(dir)
	await frames(2)

func clean():
	for suffix in ["",".tmp",".bak"]:
		if FileAccess.file_exists(PATH+suffix):
			DirAccess.remove_absolute(ProjectSettings.globalize_path(PATH+suffix))

func obj(id):
	return g.location.get_node("Objects/"+id)

func place(x,y,d):
	g.player.position = Vector2(x,y)
	g.player.facing = d

func asphalt(p: Vector2):
	# На участке 9 × 9 допускаем мел, трещины, люки и опавшие листья.
	for y in range(-4,5,2):
		for x in range(-4,5,2):
			var c = ground.get_pixelv(Vector2i(p)+Vector2i(x,y))
			if c.r8>=80 and c.r8<=190 and c.r8>=c.g8 and c.r8-c.g8<=24 and absi(c.g8-c.b8)<22:
				return true
	return false

func lane(a: Vector2, b: Vector2):
	var n = ceili(a.distance_to(b)/3.0)
	for i in range(n+1):
		var p = a.lerp(b,i/float(n))
		checked += 1
		if not g.is_free(p) or not asphalt(p):
			printerr("Road ",p," walkable=",g.is_free(p)," asphalt=",asphalt(p))
			return false
	return true

func roads():
	var ring = true
	for y in [358,1630]:
		ring = lane(Vector2(255,y),Vector2(1537,y)) and ring
	for x in [182,1610]:
		ring = lane(Vector2(x,431),Vector2(x,1557)) and ring
	for k in 4:
		var corner = [Vector2(1537,1557),Vector2(255,1557),Vector2(255,431),Vector2(1537,431)][k]
		for i in 12:
			var angle = (k+i/12.0)*PI/2
			ring = lane(corner+73*Vector2.from_angle(angle),corner+73*Vector2.from_angle(angle+PI/24)) and ring
	check(ring,"continuous clear circuit, including four bends")
	var n = 0
	for door in g.props:
		if door.kind!="entry" and door.kind!="gate":
			continue
		n += 1
		var num = door.number
		var p = door.position
		var d = "u"
		var road = true
		if num<=5:
			p.y += 12
			if num==1 or num==0:
				var mid = Vector2(p.x,318)
				var turn = Vector2(196 if num==1 else 1601,400)
				road = lane(p,mid) and lane(mid,turn) and lane(turn,Vector2(182 if num==1 else 1610,431))
			else:
				road = lane(p,Vector2(p.x,358))
		elif num<=13:
			p.y -= 25
			p.x += 22 if num<10 else -22
			d = "l" if num<10 else "r"
			road = lane(p,Vector2(182 if num<10 else 1610,p.y))
		else:
			d = "d"
			p.y -= 24
			road = lane(p,Vector2(p.x,1630))
		place(p.x,p.y,d)
		var ok = g.actions.closest()==door and door.rotation==0 and not door.flip_v and not door.flip_h
		if door.kind=="gate":
			# Событие с отходом от арки проверяется в neighbors.gd.
			ok = ok and door.target_map=="" and door.label()=="Старшаки"
		elif num==3:
			ok = ok and door.target_map=="floor1"
		else:
			press(KEY_Z)
			ok = ok and g.mode=="dialog" and g.pages[0][0]==door.label() and g.pending.is_empty()
			press(KEY_ESCAPE)
		check(road and ok,"approach and interaction: "+door.label())
	check(n==19,"18 entrances plus arch, "+str(checked)+" samples")

func run():
	clean()
	var old = SAVE.fresh()
	old.pos = [704,355]
	old.balls["yard/ball"] = [500,900]
	old.coins = 17
	SAVE.write(old,PATH)
	g = GAME.instantiate()
	g.save_path = PATH
	root.add_child(g)
	await frames(3)
	check(g.state.coins==17 and obj("ball").position==Vector2(889,1030),"upgrade from 0.3 keeps progress and moves ball")
	ground = g.location.get_node("Ground").texture.get_image()
	roads()
	var goals = 0
	var nettles = 0
	for item in g.props:
		if item.kind=="goal":
			goals += 1
		if item.kind=="nettle":
			nettles += 1
			if item.label()!="Крапива" or item.texture.get_height()<60:
				check(false,"nettle name and sprite "+item.name)
	check(goals==0 and nettles>0,"no separate goals, "+str(nettles)+" nettle patches")
	place(749,935,"r")
	await walk("right",120)
	check(g.roof.current==obj("cellar") and g.player.roof_height==62 and g.player.position.x>900,"climb from left and walk across roof")
	g.save()
	g.start_session()
	await frames(3)
	check(g.roof.current==obj("cellar") and g.player.roof_height==62,"save and restore roof")
	await walk("down",26)
	check(g.player.position.y<=954 and g.roof.current==obj("cellar"),"cannot pass through front wall")
	await walk("left",126)
	check(g.roof.current==null and g.player.roof_height==0 and g.player.position.x<770 and g.is_free(g.player.position),"return down slope")
	place(944,976,"u")
	press(KEY_Z)
	check(g.mode=="dialog" and g.pages[0][0]=="Погреб" and g.pending.is_empty(),"cellar still locked")
	press(KEY_ESCAPE)
	place(889,1046,"u")
	press(KEY_Z)
	await frames(24)
	check(g.actions.active==obj("ball") and g.ui.toast=="Попал в 5!","hit middle square on cellar")
	await frames(50)
	check(not g.actions.active and obj("ball").position==Vector2(889,1030),"ball bounced back")
	var numbered = [[7,8,9],[6,5,4],[1,2,3]]
	for row in 3:
		for col in 3:
			var p = obj("cellar").position+Vector2(-12+19*col,86-30*row)
			obj("ball").position = p
			place(p.x,p.y+16,"u")
			press(KEY_Z)
			await frames(24)
			var center = obj("ball").position + obj("ball").offset + Vector2(10,10)
			var expected = obj("cellar").position+Vector2(-12+19*col,-47+17*row)
			var score = str(numbered[row][col])
			check(g.ui.toast=="Попал в "+score+"!" and center.distance_to(expected)<1,"chalk target "+score)
			await frames(26)
	obj("ball").position = Vector2(889,1030)
	g.state.balls["yard/ball"] = [889,1030]
	place(970,1610,"u")
	await frames(2)
	check(g.nearby_nettle==null,"no notice out of range")
	await walk("up",30)
	var plant = obj("nettle_line0")
	check(g.nearby_nettle==plant and g.actions.closest()==plant,"automatic nettle notice while approaching")
	press(KEY_Z)
	check(not plant.cleared and g.mode=="dialog" and g.pages[0][0]=="Крапива","unarmed interaction")
	press(KEY_ESCAPE)
	g.events.execute(["hero"])
	g.give("sunblade")
	press(KEY_K)
	check(not plant.cleared,"item in bag alone cannot remove nettles")
	await frames(30)
	g.actions.use_item("sunblade")
	press(KEY_K)
	await frames(3)
	check(plant.cleared and g.nearby_nettle!=plant,"equipped strike removes nettles and hides notice")
	g.save()
	g.start_session()
	await frames(3)
	check(obj("nettle_line0").cleared and not obj("nettle_line1").cleared and not g.roof.current,"independent clearing state and ground level after reload")
	g.queue_free()
	await frames(3)
	clean()
	print("Yard failures: ",errors)
	quit(1 if errors else 0)
