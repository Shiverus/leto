extends CharacterBody2D
const ART = preload("res://scripts/art.gd").SPRITES
const DIR = {"u":Vector2.UP,"d":Vector2.DOWN,"l":Vector2.LEFT,"r":Vector2.RIGHT}
@export var walk_speed := 88.0
@export var run_speed := 148.0
var facing := "d"
var steps := 0.0
var moving := false
var clock := 0.0
var ride_kind := ""
var ride_time := 0.0
var ride_base := Vector2.ZERO
var blink := false
var flash := 0.0
var roof_height := 0.0

func walk(axis: Vector2, sprint: bool, agility: int) -> float:
	if axis.x != 0:
		facing = "r" if axis.x > 0 else "l"
	elif axis.y != 0:
		facing = "d" if axis.y > 0 else "u"
	velocity = axis.normalized() * ((run_speed + 2*agility) if sprint else walk_speed)
	var start = position
	if not velocity.is_zero_approx():
		move_and_slide()
	var dist = position.distance_to(start)
	moving = dist > 0.01
	steps += dist
	return dist

func kind_height(kind: String, progress: float) -> float:
	if kind=="dome":
		return 3+59*progress
	return 2+56*progress

func _draw():
	if blink:
		return
	if roof_height>0:
		draw_set_transform(Vector2(0,-roof_height))
	var p = Vector2.ZERO
	var dir = facing
	var frame = int(steps/7)%4 if moving else 0
	if ride_kind != "":
		p = ride_base - position
		dir = "d"
		match ride_kind:
			"swing": p += Vector2(-16 + [0,3,0,-3][int(clock*5)%4], -10-int(clock*5)%2)
			"slide":
				var u = clampf((ride_time-0.42)/0.84,0,1)
				var q = minf(ride_time/0.42,1)
				p += Vector2(-32+q*23+u*48,-6-q*42+smoothstep(0,1,u)*48)
				dir = "r"
			"carousel": p += Vector2(cos(ride_time*1.83)*32,-23+sin(ride_time*1.83)*15)
			"pullups":
				var lift = 0.5-0.5*cos(ride_time*TAU/1.1)
				p += Vector2(0,-18-12*lift)
				dir = "u"
				for side in [-1,1]:
					var hand = Vector2(10*side,-51)
					var shoulder = p+Vector2(6*side,-14)
					draw_line(shoulder,hand,Color("301f35"),6)
					draw_line(shoulder,hand,Color("ffc187"),3)
					draw_rect(Rect2(hand-Vector2(2,2),Vector2(5,4)),Color("ffd294"))
			"arch_climber","dome":
				var u = minf(ride_time/3,1)
				var climb = minf(1,minf(u*2.6,(1-u)*2.6))
				var over = kind_height(ride_kind,climb)
				if ride_kind=="arch_climber":
					p.x -= 33*(1.0-climb)
				dir = "u" if u<0.54 else "d"
				p += Vector2(0,-over)
				frame = int(ride_time*7)%4 if climb<1.0 else 0
			"bars":
				p.y -= 11+sin(ride_time*8)*8
				dir = "u"
			"bench": p.y += 2
			"sofa": p += Vector2(-23,-2)
			"bed": p.y -= 29
	else:
		draw_rect(Rect2(-8,-3,16,5),Color("311d364d"))
		draw_rect(Rect2(-11,-2,22,3),Color("291c385f"))
	var sprite = ART["kid"+dir+str(frame)]
	if not moving and ride_kind == "":
		var rise = roundi(1-cos(clock*2.42))
		draw_texture_rect_region(sprite,Rect2(-14,-36-rise,28,20),Rect2(0,0,28,20))
		draw_texture_rect_region(sprite,Rect2(-14,-16-rise,28,5+rise),Rect2(0,20,28,5))
		draw_texture_rect_region(sprite,Rect2(-14,-11,28,11),Rect2(0,25,28,11))
		if dir == "d" and fmod(clock,4.14)<0.14:
			for x in [-4,2]:
				draw_rect(Rect2(x,-23-rise,3,3),Color("f7c58a"))
				draw_rect(Rect2(x,-21-rise,3,1),Color("492b31"))
	else:
		if ride_kind in ["bench","swing","sofa","bed","carousel"]:
			sprite = ART.seated
		draw_texture(sprite,p.round()-Vector2(14,36))
	if flash>0:
		var d = DIR[dir]
		for i in 6:
			draw_rect(Rect2(d*(12+i)+d.orthogonal()*(i-3)*3-Vector2(0,12),Vector2(3,2)),Color("fff8aa"))
