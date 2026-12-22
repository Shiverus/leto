extends RefCounted

const DB = preload("res://data/catalog.gd")
signal leveled_up(level: int)
signal exhausted

# Сюжетные команды открывают способности независимо от первого уровня.
var data := {
	"active":false, "level":1, "xp":0, "hp":12, "mp":8,
	"equipment":{"weapon":"", "armor":"", "charm":""},
	"skills":[], "spell":""
}

func hp_max() -> int:
	return 9 + 3 * int(data.level)

func mp_max() -> int:
	return 6 + 2 * int(data.level)

func xp_goal() -> int:
	return 10 * int(data.level)

func restore(health: int, mana: int):
	data.hp = clampi(data.hp + health, 0, hp_max())
	data.mp = clampi(data.mp + mana, 0, mp_max())

func learn(id: String):
	if not DB.SKILLS.has(id):
		return
	if not data.skills.has(id):
		data.skills.append(id)
	if DB.SKILLS[id].effect == "bolt":
		data.spell = id

func equip(id: String, bag: Dictionary) -> bool:
	if not bag.has(id) or not DB.ITEMS.has(id):
		return false
	var item = DB.ITEMS[id]
	if not data.equipment.has(item.slot):
		return false
	data.equipment[item.slot] = id
	return true

func bonus(field: String) -> int:
	var value := 0
	for id in data.equipment.values():
		if DB.ITEMS.has(id):
			value += int(DB.ITEMS[id].get(field))
	return value

func power(skill) -> int:
	return skill.power + int(data.level) - 1 + bonus("magic" if skill.effect == "bolt" else "power")

func hurt(amount: int):
	data.hp = maxi(0, int(data.hp) - maxi(1, amount - bonus("defense")))
	if data.hp == 0:
		exhausted.emit()

func gain(amount: int):
	data.xp += amount
	while data.xp >= xp_goal():
		data.xp -= xp_goal()
		data.level += 1
		restore(hp_max(), mp_max())
		leveled_up.emit(data.level)
