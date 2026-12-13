/** Optional per-session disk copies. The browser owns directory permission.
 * Nothing reads the chosen folder or shares its handle across tabs. */
type Picker=(options:{mode:'readwrite'})=>Promise<FileSystemDirectoryHandle>;
const picker=()=>typeof window==='undefined'?undefined:(window as Window & {showDirectoryPicker?:Picker}).showDirectoryPicker;
export const flightStamp=()=>new Date().toISOString().replace(/[:.]/g,'-');

export class FlightFolder {
    private folder?:FileSystemDirectoryHandle;
    get supported(){return !!picker();}
    get name(){return this.folder?.name;}
    disconnect(){this.folder=undefined;}

    async choose(){
        const pick=picker();
        if(!pick)return;
        this.folder=await pick.call(window,{mode:'readwrite'});
    }

    async save(log:string){
        const folder=this.folder;
        if(!folder)return;
        // Avoid stale names and collisions between simultaneously open games.
        const name='iron-choir-flight-'+flightStamp()+'-'+crypto.randomUUID()+'.json';
        const file=await folder.getFileHandle(name,{create:true});
        const stream=await file.createWritable();
        await stream.write(log);
        await stream.close();
    }
}
