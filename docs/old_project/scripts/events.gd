extends RefCounted

const STORY = preload("res://data/story.gd")
var game

func _init(session):
	game = session

func trigger(action: String, obj = null, item := "") -> bool:
	var s = game.state
	var id = str(obj.name) if obj else item
	for rule in STORY.EVENTS:
		if rule.on != action or rule.get("map",s.map) != s.map or rule.get("id",id) != id:
			continue
		if rule.has("kind") and (not obj or rule.kind != obj.kind):
			continue
		if rule.has("once") and s.flags.get(rule.once,false):
			continue
		if rule.has("area"):
			var a = rule.area
			if not Rect2(a[0],a[1],a[2],a[3]).has_point(game.player.position):
				continue
		var c = rule.get("if",{})
		if c.has("flag") and not s.flags.get(c.flag,false):
			continue
		if c.has("unless") and s.flags.get(c.unless,false):
			continue
		if c.has("has") and not s.bag.has(c.has):
			continue
		if c.has("quest") and s.quests.get(c.quest[0],0) != c.quest[1]:
			continue
		if c.get("equipped","")=="weapon" and not game.has_weapon():
			continue
		if c.has("level") and game.hero.data.level < c.level:
			continue
		if rule.has("once"):
			s.flags[rule.once] = true
		for cmd in rule["do"]:
			execute(cmd,obj)
		game.dirty = true
		return true
	return false

func execute(cmd, obj = null):
	var a = cmd[1] if cmd.size()>1 else null
	var b = cmd[2] if cmd.size()>2 else null
	var s = game.state
	match cmd[0]:
		"clearNettle":
			if obj and obj.kind == "nettle" and game.has_weapon():
				game.remove_plant(obj)
		"give": game.give(a,1 if b == null else b)
		"take": game.give(a,-1 if b == null else -b)
		"quest":
			s.quests[a] = b
			game.status()
		"flag": s.flags[a] = true if b == null else b
		"stat": game.stat(a,b)
		"coins":
			s.coins = clampi(s.coins+a,0,999)
			game.status()
		"say": game.say(a,b)
		"tip": game.tip(a,2.5 if b == null else b)
		"sound": game.fx(a)
		"go":
			if b is String:
				game.travel(a,b)
			elif cmd.size()>=4:
				game.travel(a,"",Vector2(b,cmd[3]),cmd[4] if cmd.size()>4 else "d")
			else:
				game.travel(a)
		"draw":
			s.drawings.append([roundi(game.player.position.x),roundi(game.player.position.y)+6])
			if s.drawings.size()>24:
				s.drawings.pop_front()
		"hero":
			game.hero.data.active = true
			game.hero.learn("slash")
		"learn": game.hero.learn(a)
		"equip": game.hero.equip(a,s.bag)
		"xp": game.hero.gain(a)
		"heal": game.hero.restore(a,b if b != null else 0)
		_: push_warning("Нет команды "+str(cmd))
