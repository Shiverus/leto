extends Resource
## Идентификатор предмета определяет ключ в data/catalog.gd.
@export var title := ""
@export_multiline var description := ""
@export var icon: Texture2D
@export var action := ""
@export_enum("none", "weapon", "armor", "charm") var slot: String = "none"
@export_group("Бонусы экипировки")
@export var power := 0
@export var defense := 0
@export var magic := 0
@export_group("Восстановление при использовании")
@export var energy := 0
@export var health := 0
@export var mana := 0
