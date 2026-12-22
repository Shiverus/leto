extends "res://scripts/ui/pixel.gd"

const STORY = preload("res://data/story.gd")
const DB = preload("res://data/catalog.gd")
const TABS = ["rucksack","journal","map","help"]
@onready var game = get_parent().get_parent()
var status_time := 0.0
var tip_time := 0.0
var toast := ""
var tab := 0
var slot := 0
var confirm := false
var vignette: Texture2D

func _ready():
	var grad = Gradient.new()
	grad.colors = PackedColorArray([Color("28123300"),Color("28123300"),Color("28123355")])
	grad.offsets = PackedFloat32Array([0.0,0.4,1.0])
	vignette = GradientTexture2D.new()
	vignette.gradient = grad
	vignette.fill = GradientTexture2D.FILL_RADIAL
	vignette.fill_from = Vector2(0.5,0.5)
	vignette.fill_to = Vector2(1.18,0.5)

func reset():
	confirm = false
	tab = 0
	slot = 0
	tip_time = 0
	status_time = 0
	toast = ""

func tick(dt):
	if game.mode=="play":
		status_time = maxf(0,status_time-dt)
	if game.mode!="dialog":
		tip_time = maxf(0,tip_time-dt)

func switch(n):
	confirm = false
	slot = 0
	if game.mode=="menu" and n==tab:
		game.mode = "play"
	else:
		game.mode = "menu"
		tab = n
		game.player.moving = false
		if n==2 and game.state.map not in ["yard","dream"]:
			slot = 2 if game.state.map=="flat" else 1
	game.fx("open")
	game.save()

func quests():
	var list = STORY.TASKS.keys()
	if not game.state.quests.has("dream"):
		list.erase("dream")
	elif game.state.map=="dream":
		list = ["dream"]
	return list

func handle(e: InputEventKey) -> bool:
	var ok = e.is_action("interact")
	var back = e.is_action("cancel")
	if confirm:
		if ok:
			game.start_session(true)
		elif back or e.is_action("reset"):
			confirm = false
		return true
	for n in TABS.size():
		if e.is_action(TABS[n]):
			switch(n)
			return true
	for action in ["sound","music"]:
		if e.is_action(action):
			game.state[action] = not game.state[action]
			game.fx("ok")
			if game.mode=="play":
				game.tip(("Звук" if action=="sound" else "Музыка")+" • "+("Вкл" if game.state[action] else "Выкл"))
			game.save()
			return true
	if game.mode!="menu":
		if e.physical_keycode in [KEY_TAB,KEY_ESCAPE]:
			switch(0)
			return true
		return false
	if back:
		switch(tab)
		return true
	if e.is_action("previous") or e.is_action("next"):
		tab = posmod(tab+(-1 if e.is_action("previous") or e.shift_pressed else 1),4)
		slot = 0
		game.fx("ok")
		return true
	var dx = int(e.is_action("right"))-int(e.is_action("left"))
	var dy = int(e.is_action("down"))-int(e.is_action("up"))
	match tab:
		0:
			var ids = game.state.bag.keys()
			if not ids.is_empty():
				slot = clampi(slot+dx+4*dy,0,ids.size()-1)
				if ok:
					game.actions.use_item(ids[slot])
		1: slot = posmod(slot+dx+dy,quests().size())
		2: slot = posmod(slot+dx,3)
		3:
			slot = posmod(slot+dx,2)
			if e.is_action("reset"):
				confirm = true
	if dx or dy:
		game.fx("ok")
	return true

func _draw():
	draw_texture_rect(vignette,Rect2(0,0,512,288),false)
	if game.mode=="dialog":
		var page = game.pages[0]
		panel(24,185,464,93)
		panel(36,175,length_px(page[0])+24,21,BLUE,GOLD)
		txt(page[0],48,182,GOLD)
		paragraph(page[1],40,205,431,WHITE,13)
		if not game.arch.retreating:
			txt("↓" if game.pages.size()>1 else "Z",469,259+roundi(sin(game.time*5)),GOLD)
	elif game.mode=="menu":
		menu()
	else:
		if game.debug:
			debug_draw()
		if game.nearby_nettle and not game.nearby_nettle.cleared and not game.actions.active:
			nettle_tag(game.nearby_nettle)
		if status_time>0:
			status_panel()
		if tip_time>0:
			plate(toast,39 if status_time>0 else 11)
	if game.transition>0:
		box(0,0,512,288,Color(0.1,0.07,0.15,1.0-absf(game.transition-0.16)/0.16))

func nettle_tag(obj):
	var p = (obj.position-game.camera.position).round()
	var x = clampi(p.x,49,463)
	var y = clampi(p.y-91,9,250)
	if game.player.position.y < obj.position.y and absf(game.player.position.x-obj.position.x)<50:
		y = clampi(p.y+6,9,258)
	panel(x-43,y,86,21,Color("372535"),Color("ff994d"))
	txt("!",x-34,y+7,Color("ff984d"))
	txt("Крапива",x-24,y+7,Color("fff4bf"))
	if y<p.y:
		for i in 4:
			box(x-3+i,y+20+i,7-2*i,1,Color("ff994d"))

func hearts(x,y):
	for i in 3:
		var energy = clampi(game.state.stats.energy-i*2,0,2)
		icon("heart",x+i*16,y,1,0.25 if energy<2 else 1.0)
		if energy==1:
			draw_texture_rect_region(ART.heart,Rect2(x+i*16-10,y-10,10,20),Rect2(0,0,10,20))

func status_panel():
	var hero = game.hero
	if hero.data.active:
		panel(9,8,182,24)
		txt("ЖЗ",18,16,Color("ff937f"))
		meter(39,17,56,hero.data.hp,hero.hp_max(),Color("fb716f"))
		txt("МН",103,16,MINT)
		meter(124,17,56,hero.data.mp,hero.mp_max(),Color("62e8df"))
	else:
		panel(9,8,111,24)
		hearts(23,20)
		icon("coin",79,20)
		txt("%02d"%game.state.coins,90,17,GOLD)
	var title = game.location.title
	var w = length_px(title)+40
	panel(503-w,8,w,24)
	icon("sun" if game.state.map=="yard" else "key",517-w,20)
	txt(title,531-w,17)

func menu():
	box(0,0,512,288,Color("10142abd"))
	panel(16,12,480,264)
	for i in 4:
		var x = 26+i*116
		if tab==i:
			panel(x,21,112,24,BLUE,GOLD)
		tag(["I","J","M","H"][i],x+9,27)
		txt(["Рюкзак","Дневник","Карта","Помощь"][i],x+30,30,GOLD if tab==i else MUTED)
	box(28,50,456,1,STEEL)
	match tab:
		0: inventory()
		1: journal()
		2: atlas()
		3: help_page()
	box(28,244,456,1,STEEL)
	txt("Q / E  Вкладки",33,255,MUTED)
	txt("ESC   Назад",479,255,MUTED,1,2)
	if tab<2:
		txt("Стрелки   Выбор",251,255,MUTED,1,1)
	elif tab==2:
		txt(["← Двор →","← Этаж →","← Квартира →"][slot],248,255,GOLD,1,1)
	else:
		txt("← Управление" if slot else "Подсказки →",248,255,GOLD,1,1)
	if tip_time>0 and toast in ["Силы полны • Оставлю на потом","Здоровье и мана полны"]:
		plate(toast,219)
	if confirm:
		box(0,0,512,288,Color("0b0d22bf"))
		panel(91,100,330,85)
		txt("Начать лето заново?",256,114,GOLD,1,1)
		txt("Текущий прогресс будет удалён.",256,135,WHITE,1,1)
		txt("Z   Сначала       ESC   Отмена",256,160,MINT,1,1)

func inventory():
	var s = game.state
	var hero = game.hero
	var data = hero.data
	panel(29,61,175,173,SPACE,STEEL)
	panel(39,71,68,80,Color("385066"),Color("9aaf9d"))
	for i in 8:
		box(44,78+i*9,58,1,Color("415a6b"))
	icon("kidd0",73,110,2)
	txt("Ваня",115,78,GOLD,2)
	txt("Ур. "+str(data.level) if data.active else "10 лет",118,102)
	icon("coin",124,130)
	txt(s.coins,136,127,GOLD)
	if data.active:
		for i in 4:
			txt(["Здоровье","Мана","Опыт","Силы"][i],41,159+i*18)
			var vals = [data.hp,data.mp,data.xp,s.stats.energy]
			var ends = [hero.hp_max(),hero.mp_max(),hero.xp_goal(),6]
			txt("%d / %d"%[vals[i],ends[i]],191,159+i*18,MINT,1,2)
	else:
		txt("Силы",42,164)
		hearts(125,167)
		txt("%d/6"%s.stats.energy,178,164,MINT,1,1)
		for i in 2:
			var v = s.stats.luck if i else s.stats.agility
			var y = 187+i*22
			txt("Удача" if i else "Ловкость",42,y)
			for j in 5:
				box(117+j*13,y,10,7,(GOLD if i else MINT) if j<v else INK)
	var ids = s.bag.keys()
	if ids.is_empty():
		txt("Пока пусто",240,105,MUTED)
		return
	slot = mini(slot,ids.size()-1)
	var current = ids[slot]
	var item = DB.ITEMS[current]
	for j in 12:
		var index = j+int(slot/12.0)*12
		var x = 218+j%4*40
		var y = 61+floori(j/4.0)*36
		panel(x,y,36,32,Color("4d5856" if index==slot else "26394f"),GOLD if index==slot else STEEL)
		if index<ids.size():
			var id = ids[index]
			icon(DB.ITEMS[id].icon,x+17,y+15)
			if s.bag[id]>1:
				txt(s.bag[id],x+33,y+22,WHITE,1,2)
			if id in data.equipment.values():
				diamond(Vector2(x+6,y+6),MINT)
		else:
			box(x+16,y+15,3,2,STEEL)
	panel(382,61,101,104,SPACE,STEEL)
	icon(item.icon,432,107,3)
	txt(str(int(s.bag[current]))+" шт.",432,143,MINT,1,1)
	txt(item.title,219,178,GOLD)
	if item.action!="":
		txt("Z  "+("Снять" if current in data.equipment.values() else item.action),481,178,MINT,1,2)
	paragraph(item.description,219,195,261,WHITE,11)

func journal():
	var ids = quests()
	var id = ids[slot]
	var quest = STORY.TASKS[id]
	var step = clampi(game.state.quests.get(id,0),0,quest.steps.size()-1)
	var done = step==quest.steps.size()-1
	icon("badge" if done else "note",60,89,2)
	txt(quest.title,95,71,GOLD,2 if length_px(quest.title)<186 else 1)
	txt("Выполнено" if done else "Запись "+str(step+1),96,96,MINT)
	paragraph(quest.steps[step],43,122,418,WHITE,14)
	box(42,174,424,1,STEEL)
	txt("На память о лете",43,188,GOLD)
	txt("← %d / %d →"%[slot+1,ids.size()],469,188,MINT,1,2)
	txt("Кустов   "+str(game.state.cleared.values().count("bush")),43,210)
	txt("Пройдено   "+str(int(game.state.meters/20))+" м",279,210)

func atlas():
	var id = ["yard",game.state.map if game.state.map.begins_with("floor") else "floor3","flat"][slot]
	if not game.views.has(id):
		var room = load("res://scenes/maps/"+id+".tscn").instantiate()
		var all = []
		for child in room.get_node("Objects").get_children():
			if child is Sprite2D and child.texture:
				all.append([child.texture,child.position,child.offset,child.kind,str(child.name)])
		game.views[id] = [room.get_node("Ground").texture,all]
		room.free()
	var data = game.views[id]
	var factor = minf(211.0/data[0].get_width(),173.0/data[0].get_height())
	var size = (data[0].get_size()*factor).round()
	var pos = (Vector2(139,148)-size*0.5).round()
	panel(pos.x-3,pos.y-3,size.x+6,size.y+6,NAVY,GOLD)
	draw_texture_rect(data[0],Rect2(pos,size),false)
	var markers = []
	for ob in data[1]:
		draw_texture_rect(ob[0],Rect2((pos+(ob[1]+ob[2])*factor).round(),(ob[0].get_size()*factor).ceil()),false)
		var color = {"entry3":MINT,"cellar":GOLD,"gate":Color("ef9475"),"flat51":MINT,"mail":GOLD,"exit":MINT}
		if color.has(ob[4]):
			markers.append([pos+ob[1]*factor,color[ob[4]]])
	for m in markers:
		box(m[0].x-4,m[0].y-4,9,9,INK)
		diamond(m[0],m[1])
	if game.state.map==id:
		var v = (pos+game.player.position*factor).round()
		box(v.x-4,v.y-4,9,9,INK)
		diamond(v,WHITE)
		txt("↓",v.x,v.y-14+roundi(sin(game.time*5)),WHITE,1,1)
	txt(["Летний двор","Этаж "+id.right(1),"Квартира 51"][slot],259,65,GOLD,2)
	var legend = [["Подъезд 3","Погреб закрыт","В арке старшаки"],["Квартира 51 • этаж 3","Почта • этаж 1",""],["Выход в подъезд","",""]][slot]
	for j in 3:
		if legend[j]!="":
			diamond(Vector2(264,102+17*j),[MINT,GOLD,Color("ef9475")][j])
			txt(legend[j],277,99+17*j)
	txt(game.location.title,259,165,MINT)
	paragraph(["Домой через подъезд рядом с красным велосипедом. Третий этаж, квартира 51.","Слева иди вверх, справа вниз. У окна обойди перила. На первом этаже справа выход.","Слева кухня и ванная. Из гостиной можно пройти в спальню. Внизу справа твоя комната."][slot],259,184,216,WHITE,12)

func help_page():
	if slot==1:
		txt("Как пройти домой",37,64,GOLD)
		paragraph("Иди к третьему подъезду рядом с красным велосипедом. Подойди к двери и нажми Z. Почтовые ящики слева на первом этаже.",37,82,436)
		paragraph("Левый марш ведёт вверх, правый вниз. Поднимись к окну, поверни за перила и вернись по соседнему маршу. Клавиша Z у начала марша переносит сразу на этаж.",37,130,436)
		paragraph("Открой бирюзовую дверь 51 на третьем этаже. Выход из квартиры внизу у коврика. Для выхода во двор спустись по правому маршу на первом этаже и нажми Z.",37,190,436,MINT)
		return
	var rows = [
		["Стрелки / WASD","Ходьба по восьми направлениям"],
		["X / SHIFT","Бег"],["Z / ПРОБЕЛ / ENTER","Действие, выбор, встать"],
		["C","Показать состояние"],["I / J / M / H","Рюкзак, дневник, карта, помощь"],
		["Q / E / TAB","Сменить вкладку"],["F / F2","Полный экран / Режим автора"],
		["N / V","Звуки "+("вкл" if game.state.sound else "выкл")+"  •  Музыка "+("вкл" if game.state.music else "выкл")],
		["R","Начать заново с подтверждением"]]
	if game.hero.data.active:
		rows.append(["K / L","Взмах / Заклинание"])
	for i in rows.size():
		txt(rows[i][0],36,59+i*16,GOLD)
		txt(rows[i][1],202,59+i*16)
	var note = "Пробный запуск • Сохранение отключено" if game.preview!="" else ("Прогресс сохранён" if game.stored else "Сохранение недоступно")
	txt(note,36,226,MINT)

func debug_draw():
	var cam = game.camera.position
	var near = game.actions.closest()
	for wall in game.obstacles:
		draw_rect(Rect2(wall.position-cam,wall.size),Color("e5707555"))
	for obj in game.props:
		if not obj.cleared:
			var r = obj.bounds()
			draw_rect(Rect2(r.position-cam,r.size),GOLD if near==obj else MINT,false,1)
	var p = game.player.position
	draw_rect(Rect2(p-cam-Vector2(5,4),Vector2(10,5)),WHITE,false,1)
	panel(6,250,500,34)
	txt("%s   X %d   Y %d"%[game.state.map,p.x,p.y],14,256,GOLD)
	if near:
		txt("%s  %s    X %d   Y %d"%[near.name,near.kind,near.position.x,near.position.y],14,269)
