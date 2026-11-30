type ClassType = "Laboratório" | "Sala de aula";

export function getColor(type: ClassType) {
    if (type === "Laboratório") {
        return "bg-gold-nassau";
    }
    return "bg-green-nassau";
}
