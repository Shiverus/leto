extends Resource
## Игровые единицы. Дальность в пикселях, задержка в секундах.
@export var title := ""
@export_enum("arc", "bolt") var effect: String = "arc"
@export_range(1, 100) var power := 1
@export_range(0, 100) var cost := 0
@export_range(0.05, 5.0) var cooldown := 0.5
@export var reach := 42.0
@export var speed := 180.0
@export var tint := Color("ffe288")
