extends Node2D

const SKILLS = preload("res://data/catalog.gd").SKILLS
const DIR = preload("res://scripts/player.gd").DIR
@onready var game = get_parent()
var foes := []
var bolts := []
var cooldown := 0.0
var immunity := 0.0
var regen := 0.0
var swing := 0.0
var aim := Vector2.RIGHT
var arc
var arc_center := Vector2.ZERO

func setup():
	foes.clear()
	bolts.clear()
	cooldown = 0
	immunity = 0
	regen = 0
	swing = 0
	for actor in game.location.get_node("Objects").get_children():
		if actor.is_in_group("encounters"):
			if game.state.defeated.has(game.key(actor)):
				actor.queue_free()
			else:
				foes.append(actor)
	queue_redraw()

func activate(id: String):
	var hero = game.hero
	if not hero.data.active or not hero.data.skills.has(id) or not SKILLS.has(id) or cooldown>0:
		return
	var skill = SKILLS[id]
	if hero.data.mp < skill.cost:
		game.tip("Мало маны",0.7)
		return
	hero.data.mp -= skill.cost
	cooldown = skill.cooldown
	var origin = game.player.position - Vector2(0,game.player.roof_height)
	var direction = DIR[game.player.facing]
	var amount = hero.power(skill)
	if skill.effect == "bolt":
		bolts.append({"pos":origin,"dir":direction,"remaining":skill.reach,"skill":skill,"power":amount})
		game.fx("magic")
	else:
		aim = direction
		arc_center = origin
		arc = skill
		swing = 0.18
		game.fx("swing")
		if game.has_weapon() and not game.roof.current:
			for plant in game.props:
				if plant.kind!="nettle" or plant.cleared:
					continue
				var delta_pos = plant.bounds().get_center()-origin
				if delta_pos.length()<=skill.reach and delta_pos.normalized().dot(direction)>0.16:
					game.events.trigger("use",plant)
		for foe in foes.duplicate():
			var diff = foe.position - origin
			if diff.length()<=skill.reach and (diff.normalized().dot(direction)>0.16 or diff.length()<13) and clear_line(origin,foe.position):
				hit(foe,amount,direction)
	game.status()

func clear_line(a: Vector2, b: Vector2) -> bool:
	var ray = PhysicsRayQueryParameters2D.create(a,b,1)
	return get_world_2d().direct_space_state.intersect_ray(ray).is_empty()

func hit(foe, value: int, direction: Vector2):
	foe.hp -= value
	foe.hurt_time = 0.22
	foe.push = direction*130
	game.light.burst(foe.position,Color("b5f4ff"))
	if foe.hp <= 0:
		foes.erase(foe)
		game.state.defeated[game.key(foe)] = true
		game.hero.gain(foe.profile.experience)
		game.events.trigger("defeat",null,str(foe.name))
		foe.queue_free()
		if foes.is_empty():
			game.events.trigger("victory")
	game.status()

func tick(dt):
	if not game.hero.data.active:
		return
	immunity -= dt
	cooldown -= dt
	swing -= dt
	regen += dt
	if regen >= 1.35:
		regen = 0
		if game.hero.data.mp < game.hero.mp_max():
			game.hero.restore(0,1)
			game.status()
	for orb in bolts.duplicate():
		var before = orb.pos
		var distance = minf(orb.remaining,orb.skill.speed*dt)
		orb.pos += distance * orb.dir
		orb.remaining -= distance
		if not clear_line(before,orb.pos):
			bolts.erase(orb)
			continue
		for foe in foes:
			if orb.pos.distance_to(foe.position)<16:
				hit(foe,orb.power,orb.dir)
				orb.remaining = 0
				break
		if orb.remaining<=0:
			bolts.erase(orb)
	for foe in foes:
		foe.tick(dt,game.player.position)
		if immunity<=0 and foe.position.distance_to(game.player.position)<18:
			immunity = 1.15
			foe.push = game.player.position.direction_to(foe.position)*160
			game.hero.hurt(foe.profile.damage)
			game.fx("bump")
			game.status()
	game.player.blink = immunity>0 and int(immunity*12)%2==0
	queue_redraw()

func _draw():
	if swing>0:
		var p = arc_center-Vector2(0,14)
		var a = aim.angle() + 0.6 - swing*7
		var equipped = game.hero.data.equipment.weapon
		if equipped!="":
			var weapon = game.DB.ITEMS[equipped].icon
			draw_set_transform(p,a+PI/4,Vector2(1.55,1.55))
			draw_texture(weapon,Vector2(-4,-16))
			draw_set_transform(Vector2.ZERO)
		for i in 28:
			var d = Vector2.from_angle(a-1.25+i*0.09)
			var tip = d*(arc.reach-6)
			draw_line(p+tip*0.68,p+tip,Color(arc.tint,0.25),4)
			draw_rect(Rect2((p+tip).round(),Vector2(4,4)),arc.tint)
			if i>16:
				draw_rect(Rect2((p+tip-d*3).round(),Vector2(3,3)),Color("fffddc"))
	for b in bolts:
		var p = b.pos-Vector2(0,13)
		for j in 6:
			draw_circle((p-b.dir*j*3).round(),6.0-j,Color(b.skill.tint,0.5-j*0.08))
		draw_rect(Rect2(p-Vector2(3,3),Vector2(6,6)),Color("fffada"))
