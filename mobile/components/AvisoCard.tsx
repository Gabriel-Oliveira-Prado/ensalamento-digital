import { Pressable, StyleSheet, Text, View } from "react-native";
import { COR } from "../data/cores";
import type { Aviso } from "../data/entities/aviso";
import { tempoRelativo } from "../data/formatacao";

export default function AvisoCard({ aviso, onPress }: { aviso: Aviso; onPress?: (aviso: Aviso) => void }) {
    return (
        <Pressable style={styles.card} onPress={() => onPress?.(aviso)} accessibilityRole="button"
            accessibilityLabel={`${aviso.titulo}. ${aviso.mensagem}.${aviso.lido ? "" : " Não lido."}`}>
            <View style={styles.topo}>
                <Text style={styles.titulo}>{aviso.titulo}</Text>
                {!aviso.lido && <View style={styles.ponto} />}
            </View>
            <Text style={styles.mensagem}>{aviso.mensagem}</Text>
            <Text style={styles.rodape}>{tempoRelativo(aviso.criadoEm)}</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    card: { backgroundColor: COR.superficie, borderRadius: 16, padding: 16 },
    topo: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    ponto: { width: 10, height: 10, borderRadius: 5, backgroundColor: COR.destaque },
    titulo: { fontSize: 15, fontWeight: "700", color: COR.tinta },
    mensagem: { marginTop: 10, color: COR.tinta },
    rodape: { marginTop: 10, fontSize: 12, color: COR.tintaSuave },
});
