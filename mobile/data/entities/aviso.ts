export type Aviso = {
    id: number;
    titulo: string;
    mensagem: string;
    criadoEm: string;
    lido: boolean;
};

export const DIAS_PARA_SER_NOVO = 7;
export const contarNaoLidos = (avisos: Aviso[]): number => avisos.filter((aviso) => !aviso.lido).length;
