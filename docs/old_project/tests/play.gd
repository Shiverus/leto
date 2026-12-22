extends SceneTree
# godot --headless --path . --script res://tests/play.gd
const GAME = preload("res://scenes/main.tscn")
const SAVE = preload("res://scripts/save.gd")
const PATH = "user://leto_gameplay_test.json"
var g
var errors := 0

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

func raw_key(key, down):
	var e = InputEventKey.new()
	e.physical_keycode = key
	e.keycode = key
	e.pressed = down
	Input.parse_input_event(e)

func clean():
	for suffix in ["",".tmp",".bak"]:
		if FileAccess.file_exists(PATH+suffix):
			DirAccess.remove_absolute(ProjectSettings.globalize_path(PATH+suffix))

func obj(id):
	return g.location.get_node("Objects/"+id)

func place(x,y,d):
	g.player.position = Vector2(x,y)
	g.player.facing = d

func route(start,finish):
	var dir = signi(finish-start)
	for i in range(start,finish,dir):
		var up = dir>0
		place(206 if up else 304,330,"u")
		Input.action_press("up")
		await frames(130)
		Input.action_release("up")
		var across = "right" if up else "left"
		Input.action_press(across)
		await frames(67)
		Input.action_release(across)
		Input.action_press("down")
		await frames(137)
		Input.action_release("down")
		check(g.state.map=="floor"+str(i+dir) and g.player.position.y>320,"walk landing %d to %d"%[i,i+dir])

func run():
	clean()
	g = GAME.instantiate()
	g.save_path = PATH
	root.add_child(g)
	await frames(3)
	check(g.props.size()==298 and g.ui.status_time==0 and not g.hero.data.active,"peaceful start / hidden HUD")
	var start = g.player.position
	raw_key(KEY_W,true)
	await frames(70)
	raw_key(KEY_W,false)
	await frames(2)
	check(g.player.position.y < start.y-50 and g.player.position.y>=271 and g.actions.closest()==obj("entry3"),"W input & door collision "+str(g.player.position))
	raw_key(KEY_Z,true)
	await frames(2)
	raw_key(KEY_Z,false)
	await frames(23)
	check(g.state.map=="floor1","Z on entrance")
	if g.state.map!="floor1":
		g.load_map("floor1")
	place(90,359,"d")
	press(KEY_Z)
	check(g.mode=="dialog" and g.state.quests.get("marble")==1,"mailbox letter")
	await frames(2)
	press(KEY_Z)
	await route(1,5)
	await route(5,1)
	place(304,320,"u")
	press(KEY_Z)
	await frames(24)
	check(g.state.map=="yard","return to yard")
	place(594,655,"u")
	press(KEY_Z)
	check(g.state.bag.has("marble"),"red mushroom")
	press(KEY_ENTER)
	g.load_map("floor3")
	place(392,330,"u")
	press(KEY_Z)
	await frames(23)
	check(g.state.map=="flat","only door 51 opens")
	place(386,140,"u")
	press(KEY_Z)
	check(g.state.bag.has("badge") and not g.state.bag.has("marble") and g.state.stats.luck==2,"cat reward")
	press(KEY_Z)
	place(504,340,"u")
	press(KEY_Z)
	check(obj("fold").shape.shape.size.x==107,"folding table blocker")
	g.actions.use(obj("tv"))
	check(obj("tv").switched,"television")
	g.actions.use(obj("fridge"))
	press(KEY_Z)
	g.actions.use(obj("fridge"))
	press(KEY_Z)
	check(g.state.bag.apple==3,"fridge once")
	place(221,496,"d")
	press(KEY_Z)
	await frames(26)
	check(g.state.map=="floor3","return to stairs")
	g.load_map("yard")
	g.actions.use(obj("bush0"))
	check(g.state.bag.has("leaf") and obj("bush0").cleared,"leaf drop")
	g.actions.use(obj("nettle_line0"))
	check(not obj("nettle_line0").cleared,"nettle requires equipment")
	press(KEY_ESCAPE)
	g.state.flags.nettleQuest=true
	g.actions.use(obj("nettle_line0"))
	check(not obj("nettle_line0").cleared,"legacy quest flag cannot override equipment")
	press(KEY_ESCAPE)
	g.give("sunblade")
	g.hero.equip("sunblade",g.state.bag)
	g.actions.use(obj("nettle_line0"))
	check(obj("nettle_line0").cleared,"equipped weapon enables clearing")
	g.give("sunblade",-1)
	for id in ["bench26","swing586","slide","carousel","bars853","ball"]:
		var ob = obj(id)
		g.actions.use(ob)
		await frames(4)
		check(g.actions.active==ob,"activity "+id)
		press(KEY_Z)
	g.load_map("flat")
	g.actions.use(obj("books17"))
	check(g.pages.size()==2 and g.state.quests.herb==1,"herbarium")
	press(KEY_Z)
	press(KEY_Z)
	g.save()
	var snap = SAVE.read(PATH)
	check(snap.map=="flat" and snap.switched["flat/fold"] and snap.cleared.has("yard/nettle_line0"),"disk save")
	g.start_session()
	check(obj("tv").switched and obj("fold").switched and g.state.bag.badge==1,"restore")
	g.stat("energy",-3)
	press(KEY_I)
	await frames(2)
	check(g.mode=="menu","inventory")
	press(KEY_RIGHT)
	press(KEY_RIGHT)
	press(KEY_Z)
	check(g.state.stats.energy==5 and g.state.bag.apple==2,"food in menu")
	press(KEY_J)
	await frames(2)
	press(KEY_DOWN)
	await frames(2)
	press(KEY_M)
	await frames(2)
	for i in 3:
		press(KEY_RIGHT)
		await frames(2)
	press(KEY_H)
	await frames(2)
	press(KEY_RIGHT)
	await frames(2)
	press(KEY_R)
	await frames(2)
	check(g.ui.confirm,"reset requires confirmation")
	press(KEY_ESCAPE)
	press(KEY_H)
	press(KEY_F2)
	await frames(2)
	press(KEY_F2)
	g.load_map("yard")
	g.actions.use_item("chalk")
	check(g.state.drawings.size()==1,"chalk")
	g.save()
	var original = FileAccess.get_file_as_string(PATH)
	g.preview = "dream"
	g.start_session()
	await frames(3)
	press(KEY_Z)
	check(g.combat.foes.size()==3 and g.hero.data.equipment.weapon=="sunblade","dream equipment")
	var power = g.hero.power(g.DB.SKILLS.slash)
	g.actions.use_item("sunblade")
	check(g.hero.power(g.DB.SKILLS.slash)==power-3,"unequip")
	g.actions.use_item("sunblade")
	var enemy = g.combat.foes[0]
	place(280,170,"r")
	press(KEY_K)
	check(enemy.hp==4,"arc damage")
	press(KEY_K)
	check(enemy.hp==4,"cooldown")
	await frames(25)
	press(KEY_L)
	check(g.hero.data.mp==6,"mana cost")
	await frames(18)
	check(g.combat.foes.size()==2,"spell hit")
	g.combat.foes[0].position=g.player.position
	await frames(2)
	check(g.hero.data.hp<g.hero.hp_max(),"enemy touch")
	g.actions.use_item("dew")
	check(g.hero.data.hp==g.hero.hp_max(),"restore potion")
	for foe in g.combat.foes.duplicate():
		g.combat.hit(foe,10,Vector2.RIGHT)
	await frames(2)
	check(g.hero.data.level==2 and g.state.quests.dream==1 and g.combat.foes.size()==0,"experience and victory event")
	press(KEY_Z)
	g.actions.use(obj("wake"))
	await frames(3)
	check(g.state.map=="yard" and not g.hero.data.active and FileAccess.get_file_as_string(PATH)==original,"isolated preview and clean wake")
	g.queue_free()
	await frames(3)
	clean()
	print("Failures: ",errors)
	quit(1 if errors else 0)
