@tool
extends Sprite2D
## Имя узла в Objects является ID в правилах сюжета и в сохранениях.
## Координата узла — середина нижней границы занятого места.
@export var kind := "bench"
@export var number := 0
@export var footprint := Vector2(32, 12):
	set(value):
		footprint = value.max(Vector2.ONE)
		queue_redraw()
@export var idle_frame: Texture2D
@export var walkable := false
@export var show_footprint := false:
	set(value):
		show_footprint = value
		queue_redraw()
@export_group("Осмотр")
@export var caption := ""
@export_multiline var description := ""
@export_group("Переход")
@export var target_map := ""
@export var target_spawn := "Start"

const ART = preload("res://scripts/art.gd").SPRITES
const THINGS = preload("res://data/story.gd").THINGS
var cleared := false
var blocker: StaticBody2D
var shape: CollisionShape2D
var first_texture: Texture2D
var switched := false

func _draw():
	if Engine.is_editor_hint() and (show_footprint or not texture):
		var rect = Rect2(-footprint.x/2, -footprint.y, footprint.x, footprint.y)
		draw_rect(rect, Color("4af2c455"))
		draw_rect(rect, Color("94ffe4"), false, 1.0)

func _ready():
	if Engine.is_editor_hint():
		return
	add_to_group("props")
	first_texture = texture
	if not walkable:
		blocker = StaticBody2D.new()
		shape = CollisionShape2D.new()
		shape.shape = RectangleShape2D.new()
		update_size()
		blocker.add_child(shape)
		add_child(blocker)

func update_size():
	if shape:
		shape.shape.size = footprint
		shape.position.y = -footprint.y / 2

func bounds() -> Rect2:
	return Rect2(global_position - Vector2(footprint.x/2,footprint.y), footprint)

func label() -> String:
	if caption != "":
		return caption
	match kind:
		"door": return "Квартира " + str(number)
		"entry": return "Подъезд " + str(number)
		"up": return "На %d этаж" % (number + 1)
		"down": return "На %d этаж" % (number - 1)
	return THINGS.get(kind,[kind])[0]

func examine() -> String:
	if description != "":
		return description
	var info = THINGS.get(kind,[])
	return info[1] if info.size() >= 2 else "Пока здесь тихо."

func clear():
	cleared = true
	if blocker:
		blocker.collision_layer = 0
	texture = ART["stump" if kind == "bush" else "cutNettle"]
	offset = Vector2(-floorf(texture.get_width()*0.5),-texture.get_height())

func switch_state(active: bool):
	switched = active
	if kind == "fold":
		footprint.x = 107 if active else 41
		update_size()
		texture = ART.fold1 if active else first_texture
	if kind == "tv":
		texture = ART.tv1 if active else first_texture

func animate(t: float, rider: bool, p: Vector2):
	if cleared or not texture:
		return
	match kind:
		"neighbor":
			if idle_frame:
				texture = idle_frame if fmod(t+position.x*0.076,3.95)<0.19 else first_texture
		"loft":
			if idle_frame:
				texture = idle_frame if fmod(t,2.3)<0.58 else first_texture
		"gate":
			var beat = int(t*2.6)%9
			texture = ART.gate1 if beat==1 else (ART.gate2 if beat==6 else first_texture)
		"cat": texture = ART.cat1 if fmod(t,4.0)<0.8 else first_texture
		"nettle": texture = ART["nettle"+str(1+roundi(sin(t*2.4+position.x*0.05)))]
		"carousel": texture = ART["carousel"+str(int(t*14)%8)] if rider else first_texture
		"swing": texture = ART["swing"+str(int(t*(5.0 if rider else 1.3))%4)]
		"wake": modulate.a = 0.8 + 0.2*sin(4*t)
	var behind = p.y < position.y and get_rect().grow(6).has_point(p-position)
	if kind in ["pullups","arch_climber","dome","neighbor","pram"] and absf(p.x-position.x)>footprint.x/2+4:
		behind = false
	if behind and not rider and z_index >= 0 and not kind in ["ball","cat","chair","wake"]:
		self_modulate.a = 0.38 if kind == "tree" else 0.54
	else:
		self_modulate.a = 1
