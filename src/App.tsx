import * as React from 'react';
import { useState, useEffect } from 'react';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  User as FirebaseUser
} from 'firebase/auth';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot,
  doc,
  getDoc,
  setDoc,
  Timestamp,
  addDoc
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, db, storage } from './lib/firebase';
import { handleFirestoreError, OperationType } from './lib/error-handler';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './components/ui/card';
import { Input } from './components/ui/input';
import { Badge } from './components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Label } from './components/ui/label';
import { ScrollArea } from './components/ui/scroll-area';
import { Alert, AlertDescription, AlertTitle } from './components/ui/alert';
import { Separator } from './components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Toaster } from './components/ui/sonner';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from './components/ui/dialog';
import { 
  LogOut, 
  Upload, 
  FileText, 
  CheckCircle, 
  AlertCircle, 
  Clock, 
  BookOpen, 
  Plus, 
  GraduationCap,
  Calendar,
  ChevronRight,
  FileCheck,
  MoreVertical,
  Download
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Types ---
type UserRole = 'student' | 'teacher';

interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  studentId?: string;
}

interface Assignment {
  id: string;
  title: string;
  description: string;
  subject: string;
  deadline: Timestamp;
  teacherId: string;
  createdAt: Timestamp;
}

interface Submission {
  id: string;
  assignmentId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  fileName: string;
  fileType: string;
  fileUrl: string;
  submittedAt: Timestamp;
  status: 'submitted' | 'graded';
  grade?: string;
  feedback?: string;
}

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        // Fetch or create profile
        try {
          const docRef = doc(db, 'users', u.uid);
          const docSnap = await getDoc(docRef);
          
          if (docSnap.exists()) {
            setProfile(docSnap.data() as UserProfile);
          } else {
            // New user, default to student for safety
            const newProfile: UserProfile = {
              uid: u.uid,
              email: u.email || '',
              displayName: u.displayName || 'Anonymous',
              role: 'student'
            };
            await setDoc(docRef, newProfile);
            setProfile(newProfile);
          }
        } catch (error) {
          console.error("Error fetching profile:", error);
          toast.error("បញ្ហាក្នុងការទាញយកទិន្នន័យអ្នកប្រើប្រាស់");
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const login = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error(error);
      toast.error("ការចូលប្រើប្រាស់បានបរាជ័យ");
    }
  };

  const logout = () => signOut(auth);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50 font-sans">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-500 font-medium animate-pulse">កំពុងដំណើរការ...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 selection:bg-indigo-100 selection:text-indigo-700">
      <Toaster position="top-right" />
      
      {!user ? (
        <LoginPage onLogin={login} />
      ) : (
        <div className="max-w-7xl mx-auto px-6 py-10">
          <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200">
                <GraduationCap className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-black tracking-tight text-slate-800">Student Portal</h1>
                <p className="text-slate-500 text-sm">សួស្ដី, <span className="font-bold text-indigo-600">{profile?.displayName}</span> • {profile?.role === 'teacher' ? 'គ្រូបង្រៀន' : 'សិស្ស'}</p>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              {profile?.role === 'teacher' && (
                <CreateAssignmentModal teacherId={user.uid} />
              )}
              <Button variant="ghost" size="sm" onClick={logout} className="gap-2 text-slate-500 hover:text-red-500 hover:bg-red-50 rounded-full px-4">
                <LogOut className="w-4 h-4" />
                ចាកចេញ
              </Button>
            </div>
          </header>

          <main className="grid grid-cols-1 gap-8">
            {!profile ? (
              <SkeletonList />
            ) : profile.role === 'teacher' ? (
              <TeacherDashboard teacherId={user.uid} />
            ) : (
              <StudentDashboard studentProfile={profile} />
            )}
          </main>
        </div>
      )}
    </div>
  );
}

// --- Components ---

function LoginPage({ onLogin }: { onLogin: () => void }) {
  return (
    <div className="flex items-center justify-center min-h-screen bg-slate-50 p-6">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md bg-white p-10 md:p-14 space-y-10 rounded-[3rem] shadow-xl shadow-slate-200 border border-slate-100"
      >
        <div className="text-center space-y-4">
          <div className="inline-flex items-center justify-center p-5 bg-indigo-600 rounded-3xl shadow-xl shadow-indigo-100 mb-2">
            <GraduationCap className="w-14 h-14 text-white" />
          </div>
          <h2 className="text-4xl font-black text-slate-900 tracking-tighter">កិច្ចការផ្ទះ</h2>
          <p className="text-slate-500 text-lg leading-relaxed">ចូលប្រើប្រាស់ដើម្បីគ្រប់គ្រង<br/>កិច្ចការផ្ទះរបស់អ្នក</p>
        </div>

        <Button 
          onClick={onLogin} 
          className="w-full py-8 text-xl font-bold rounded-2xl bg-indigo-600 hover:bg-indigo-700 transition-all duration-300 shadow-xl shadow-indigo-100 active:scale-95"
        >
          ចូលប្រើជាមួយ Google
        </Button>

        <div className="flex justify-center flex-wrap gap-2 pt-4 border-t border-slate-50">
          <Badge variant="outline" className="rounded-md border-slate-100 text-slate-400 font-mono text-[10px]">PDF</Badge>
          <Badge variant="outline" className="rounded-md border-slate-100 text-slate-400 font-mono text-[10px]">DOCX</Badge>
          <Badge variant="outline" className="rounded-md border-slate-100 text-slate-400 font-mono text-[10px]">XLSX</Badge>
          <Badge variant="outline" className="rounded-md border-slate-100 text-slate-400 font-mono text-[10px]">PPTX</Badge>
        </div>
      </motion.div>
    </div>
  );
}

function TeacherDashboard({ teacherId }: { teacherId: string }) {
  return (
    <Tabs defaultValue="assignments" className="space-y-8">
      <TabsList className="inline-flex w-auto bg-white border border-slate-200 p-1.5 rounded-2xl shadow-sm">
        <TabsTrigger value="assignments" className="px-8 py-2.5 rounded-xl data-[state=active]:bg-indigo-600 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300">កិច្ចការទាំងអស់</TabsTrigger>
        <TabsTrigger value="submissions" className="px-8 py-2.5 rounded-xl data-[state=active]:bg-indigo-600 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300">ការបញ្ជូនរបស់សិស្ស</TabsTrigger>
      </TabsList>
      
      <TabsContent value="assignments" className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 font-sans">
          <AssignmentList teacherId={teacherId} isAdmin={true} />
        </div>
      </TabsContent>
      
      <TabsContent value="submissions">
        <SubmissionList teacherId={teacherId} role="teacher" />
      </TabsContent>
    </Tabs>
  );
}

function StudentDashboard({ studentProfile }: { studentProfile: UserProfile }) {
  return (
    <Tabs defaultValue="browse" className="space-y-8">
      <TabsList className="inline-flex w-auto bg-white border border-slate-200 p-1.5 rounded-2xl shadow-sm">
        <TabsTrigger value="browse" className="px-8 py-2.5 rounded-xl data-[state=active]:bg-indigo-600 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300">កិច្ចការផ្ទះថ្មី</TabsTrigger>
        <TabsTrigger value="my-submissions" className="px-8 py-2.5 rounded-xl data-[state=active]:bg-indigo-600 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300">កិច្ចការរបស់ខ្ញុំ</TabsTrigger>
      </TabsList>

      <TabsContent value="browse">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <AssignmentList studentId={studentProfile.uid} />
        </div>
      </TabsContent>

      <TabsContent value="my-submissions">
        <SubmissionList studentId={studentProfile.uid} role="student" />
      </TabsContent>
    </Tabs>
  );
}

function AssignmentList({ teacherId, studentId, isAdmin = false }: { teacherId?: string, studentId?: string, isAdmin?: boolean }) {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let q;
    if (teacherId) {
      q = query(collection(db, 'assignments'), where('teacherId', '==', teacherId), orderBy('createdAt', 'desc'));
    } else {
      q = query(collection(db, 'assignments'), orderBy('createdAt', 'desc'));
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Assignment));
      setAssignments(data);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'assignments');
    });

    return () => unsubscribe();
  }, [teacherId]);

  if (loading) return <SkeletonList />;
  if (assignments.length === 0) return (
    <div className="text-center py-20 bg-white rounded-3xl border-2 border-dashed border-slate-100">
      <BookOpen className="w-12 h-12 text-slate-200 mx-auto mb-4" />
      <p className="text-slate-400 font-medium">មិនមានកិច្ចការត្រូវបានដាក់នៅឡើយទេ</p>
    </div>
  );

  return (
    <AnimatePresence mode="popLayout">
      {assignments.map((assignment) => (
        <motion.div
          key={assignment.id}
          layout
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="group"
        >
          <Card className="overflow-hidden border border-slate-100 shadow-sm hover:shadow-xl hover:shadow-indigo-50 transition-all duration-500 rounded-[2rem] bg-white">
            <CardHeader className="bg-slate-50/30 pb-4">
              <div className="flex justify-between items-start mb-3">
                <Badge className="bg-indigo-50 text-indigo-600 border-none px-3 py-1 font-bold text-[10px] tracking-wider uppercase">{assignment.subject}</Badge>
                <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-black uppercase tracking-widest">
                  <Clock className="w-3 h-3 text-red-400" />
                  {new Date(assignment.deadline.toMillis()).toLocaleDateString('km-KH')}
                </div>
              </div>
              <CardTitle className="text-xl font-black leading-tight text-slate-800 group-hover:text-indigo-600 transition-colors">{assignment.title}</CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <p className="text-slate-500 text-sm line-clamp-3 leading-relaxed mb-6 font-medium">{assignment.description}</p>
              {!isAdmin && <SubmitHomeworkModal assignment={assignment} studentId={studentId!} />}
              {isAdmin && (
                <div className="flex items-center justify-between mt-2 pt-4 border-t border-slate-50">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Teacher Mode</span>
                  <Badge variant="outline" className="rounded-full text-slate-400 border-slate-100">Managing</Badge>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </AnimatePresence>
  );
}

function CreateAssignmentModal({ teacherId }: { teacherId: string }) {
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    subject: '',
    deadline: ''
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.deadline) return;

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'assignments'), {
        ...formData,
        teacherId,
        deadline: Timestamp.fromDate(new Date(formData.deadline)),
        createdAt: Timestamp.now()
      });
      toast.success("បានបង្កើតកិច្ចការថ្មីដោយជោគជ័យ");
      setOpen(false);
      setFormData({ title: '', description: '', subject: '', deadline: '' });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'assignments');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 rounded-2xl px-8 py-6 bg-indigo-600 hover:bg-indigo-700 shadow-xl shadow-indigo-100 font-bold transition-transform active:scale-95">
          <Plus className="w-5 h-5" />
          បង្កើតកិច្ចការថ្មី
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[550px] rounded-[3rem] p-10">
        <DialogHeader>
          <DialogTitle className="text-3xl font-black text-slate-900">ដាក់កិច្ចការផ្ទះថ្មី</DialogTitle>
          <DialogDescription className="text-slate-500 text-lg">បំពេញព័ត៌មានខាងក្រោមដើម្បីដាក់កិច្ចការឱ្យសិស្ស</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-8 pt-6">
          <div className="space-y-3">
            <Label htmlFor="title" className="font-black text-xs uppercase tracking-widest text-slate-400">ចំណងជើងកិច្ចការ</Label>
            <Input 
              id="title" 
              placeholder="ឧទាហរណ៍៖ សំណេរភាសាខ្មែរ" 
              className="h-14 rounded-2xl border-slate-100 bg-slate-50 focus:bg-white focus:ring-4 focus:ring-indigo-100 transition-all font-medium"
              value={formData.title}
              onChange={e => setFormData({ ...formData, title: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-3">
              <Label htmlFor="subject" className="font-black text-xs uppercase tracking-widest text-slate-400">មុខវិជ្ជា</Label>
              <Input 
                id="subject" 
                placeholder="គណិតវិទ្យា" 
                className="h-14 rounded-2xl border-slate-100 bg-slate-50 focus:bg-white focus:ring-4 focus:ring-indigo-100 transition-all font-medium"
                value={formData.subject}
                onChange={e => setFormData({ ...formData, subject: e.target.value })}
              />
            </div>
            <div className="space-y-3">
              <Label htmlFor="deadline" className="font-black text-xs uppercase tracking-widest text-slate-400">ថ្ងៃផុតកំណត់</Label>
              <Input 
                id="deadline" 
                type="date" 
                className="h-14 rounded-2xl border-slate-100 bg-slate-50 focus:bg-white focus:ring-4 focus:ring-indigo-100 transition-all font-medium"
                value={formData.deadline}
                onChange={e => setFormData({ ...formData, deadline: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-3">
            <Label htmlFor="description" className="font-black text-xs uppercase tracking-widest text-slate-400">សេចក្ដីណែនាំ</Label>
            <textarea 
              id="description" 
              className="w-full min-h-[120px] rounded-3xl border border-slate-100 bg-slate-50 p-6 text-sm focus:outline-none focus:bg-white focus:ring-4 focus:ring-indigo-100 transition-all font-medium"
              placeholder="បញ្ជាក់ពីអ្វីដែលសិស្សត្រូវធ្វើ..."
              value={formData.description}
              onChange={e => setFormData({ ...formData, description: e.target.value })}
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={submitting} className="w-full py-8 rounded-[2rem] text-xl font-bold bg-indigo-600 hover:bg-indigo-700 shadow-xl shadow-indigo-100 transition-all">
              {submitting ? 'កំពុងរក្សាទុក...' : 'រក្សាទុកកិច្ចការ'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SubmitHomeworkModal({ assignment, studentId }: { assignment: Assignment, studentId: string }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleUpload = async () => {
    if (!file || !auth.currentUser) return;

    setUploading(true);
    try {
      const storageRef = ref(storage, `submissions/${assignment.id}/${studentId}/${Date.now()}_${file.name}`);
      const snapshot = await uploadBytes(storageRef, file);
      const fileUrl = await getDownloadURL(snapshot.ref);

      await addDoc(collection(db, 'submissions'), {
        assignmentId: assignment.id,
        assignmentTitle: assignment.title,
        studentId,
        studentName: auth.currentUser.displayName || 'Anonymous',
        studentEmail: auth.currentUser.email || '',
        fileName: file.name,
        fileType: file.type,
        fileUrl,
        submittedAt: Timestamp.now(),
        status: 'submitted'
      });

      toast.success("កិច្ចការរបស់អ្នកត្រូវបានបញ្ជូនដោយជោគជ័យ");
      setOpen(false);
      setFile(null);
    } catch (error) {
      console.error(error);
      toast.error("មានបញ្ហាក្នុងការបង្ហោះឯកសារ");
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="w-full py-8 gap-3 rounded-[2rem] bg-indigo-600 text-white hover:bg-indigo-700 shadow-lg shadow-indigo-100 font-bold transition-all active:scale-95">
          <Upload className="w-5 h-5" />
          បញ្ជូនកិច្ចការផ្ទះ
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px] rounded-[3rem] p-10">
        <DialogHeader>
          <DialogTitle className="text-3xl font-black text-slate-900">បង្ហោះកិច្ចការ</DialogTitle>
          <DialogDescription className="text-lg">បញ្ចូលឯកសារ PDF, Word, Excel, ឬ PowerPoint</DialogDescription>
        </DialogHeader>
        <div className="py-8 space-y-6">
          <div 
            className={`border-[3px] border-dashed rounded-[2.5rem] p-12 text-center transition-all duration-500 cursor-pointer ${file ? 'border-green-400 bg-green-50/50' : 'border-slate-100 bg-slate-50 hover:border-indigo-400 hover:bg-indigo-50/30'}`}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
            }}
          >
            {file ? (
              <div className="flex flex-col items-center gap-4">
                <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
                  <FileCheck className="w-10 h-10 text-green-600 animate-in zoom-in duration-300" />
                </div>
                <div className="space-y-2">
                  <p className="font-black text-slate-800 text-lg line-clamp-1">{file.name}</p>
                  <p className="text-sm font-bold text-slate-400">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setFile(null)} className="text-red-500 hover:text-red-600 hover:bg-red-50 rounded-full px-6 font-bold uppercase text-[10px] tracking-widest mt-2">បោះបង់</Button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-6">
                <div className="w-24 h-24 bg-white rounded-full shadow-2xl shadow-indigo-100/50 flex items-center justify-center">
                  <Upload className="w-10 h-10 text-indigo-500" />
                </div>
                <div>
                  <p className="font-black text-slate-800 text-xl">អូសឯកសារដាក់ទីនេះ</p>
                  <p className="text-sm font-medium text-slate-400 mt-2 italic">ឬ ស្វែងរកក្នុងកុំព្យូទ័ររបស់អ្នក</p>
                </div>
                <Input 
                  type="file" 
                  className="hidden" 
                  id="file-upload" 
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                  onChange={e => setFile(e.target.files?.[0] || null)}
                />
                <Button asChild variant="outline" className="rounded-2xl px-10 h-12 border-slate-200 font-bold hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition-all">
                  <label htmlFor="file-upload" className="cursor-pointer">ជ្រើសរើសឯកសារ</label>
                </Button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-center gap-3 opacity-40">
            <Badge variant="outline" className="rounded-md text-[9px] font-black uppercase">PDF</Badge>
            <Badge variant="outline" className="rounded-md text-[9px] font-black uppercase">DOCX</Badge>
            <Badge variant="outline" className="rounded-md text-[9px] font-black uppercase">XLSX</Badge>
            <Badge variant="outline" className="rounded-md text-[9px] font-black uppercase">PPTX</Badge>
          </div>
        </div>
        <DialogFooter>
          <Button 
            disabled={!file || uploading} 
            onClick={handleUpload} 
            className="w-full py-8 rounded-[2rem] text-xl font-bold bg-indigo-600 hover:bg-indigo-700 shadow-xl shadow-indigo-100 transition-all"
          >
            {uploading ? 'កំពុងបង្ហោះ...' : 'បញ្ជូនឯកសារឥឡូវនេះ'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SubmissionList({ studentId, teacherId, role }: { studentId?: string, teacherId?: string, role: 'student' | 'teacher' }) {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let q;
    if (role === 'student' && studentId) {
      q = query(collection(db, 'submissions'), where('studentId', '==', studentId), orderBy('submittedAt', 'desc'));
    } else {
      q = query(collection(db, 'submissions'), orderBy('submittedAt', 'desc'));
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Submission));
      setSubmissions(data);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'submissions');
    });

    return () => unsubscribe();
  }, [studentId, role]);

  if (loading) return <SkeletonList />;
  if (submissions.length === 0) return (
    <div className="text-center py-24 bg-white rounded-[2.5rem] border border-slate-100 shadow-sm">
      <FileText className="w-16 h-16 text-slate-100 mx-auto mb-6" />
      <p className="text-slate-400 font-bold text-lg">មិនទាន់មានការបញ្ជូនកិច្ចការនៅឡើយទេ</p>
    </div>
  );

  return (
    <div className="grid grid-cols-1 gap-6">
      {submissions.map((submission) => (
        <Card key={submission.id} className="overflow-hidden border border-slate-100 shadow-sm hover:shadow-lg transition-all duration-300 rounded-[2rem] bg-white">
          <CardContent className="p-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
              <div className="flex items-start gap-6">
                <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center shrink-0 border border-slate-100 shadow-inner">
                  <FileText className="w-8 h-8 text-indigo-500" />
                </div>
                <div className="space-y-2">
                  <h3 className="font-black text-xl text-slate-800 leading-tight">{submission.fileName}</h3>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-slate-500">សិស្ស៖ <span className="text-indigo-600 font-bold">{submission.studentName}</span></p>
                    <span className="text-slate-300">•</span>
                    <span className="text-[10px] font-black uppercase tracking-tighter text-slate-400 bg-slate-50 px-2 py-1 rounded-md">
                      {new Date(submission.submittedAt.toMillis()).toLocaleString('km-KH')}
                    </span>
                  </div>
                  <div className="pt-2">
                    <Badge className={submission.status === 'graded' ? 'bg-green-50 text-green-600 border-none px-3 py-1 font-bold italic' : 'bg-indigo-50 text-indigo-600 border-none px-3 py-1 font-bold italic'}>
                      {submission.status === 'graded' ? 'GRADED • រួចរាល់' : 'SUBMITTED • រង់ចាំការកែ'}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Button variant="outline" size="lg" asChild className="rounded-2xl gap-3 border-slate-100 h-14 px-8 font-bold hover:bg-slate-50">
                  <a href={submission.fileUrl} target="_blank" rel="noopener noreferrer">
                    <Download className="w-5 h-5 text-indigo-500" />
                    ទាញយក
                  </a>
                </Button>
                {role === 'teacher' && <GradeSubmissionModal submission={submission} />}
              </div>
            </div>
            
            {submission.status === 'graded' && submission.feedback && (
              <div className="mt-8 pt-8 border-t border-slate-50">
                <div className="bg-indigo-50/50 p-6 rounded-[1.5rem] border border-indigo-100 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-[10px] font-black uppercase text-indigo-400 tracking-[0.2em]">Teacher's Feedback</p>
                    {submission.grade && (
                       <div className="flex items-center gap-1">
                         <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">និទ្ទេស </span>
                         <span className="text-2xl font-black text-indigo-600 ml-1">{submission.grade}</span>
                       </div>
                    )}
                  </div>
                  <p className="text-slate-700 leading-relaxed font-medium">"{submission.feedback}"</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function GradeSubmissionModal({ submission }: { submission: Submission }) {
  const [open, setOpen] = useState(false);
  const [grade, setGrade] = useState(submission.grade || '');
  const [feedback, setFeedback] = useState(submission.feedback || '');
  const [submitting, setSubmitting] = useState(false);

  const handleGrade = async () => {
    setSubmitting(true);
    try {
      await setDoc(doc(db, 'submissions', submission.id), {
        ...submission,
        grade,
        feedback,
        status: 'graded'
      });
      toast.success("បានដាក់ពិន្ទុដោយជោគជ័យ");
      setOpen(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'submissions');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm" className="rounded-full bg-slate-900 text-white hover:bg-slate-800">កែឯកសារ</Button>
      </DialogTrigger>
      <DialogContent className="rounded-[2.5rem] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold">ដាក់ពិន្ទុ និងមតិយោបល់</DialogTitle>
          <DialogDescription>ពិនិត្យឯកសារមុននឹងផ្ដល់ការដាក់ពិន្ទុ</DialogDescription>
        </DialogHeader>
        <div className="space-y-6 py-4">
          <div className="space-y-3">
            <Label className="font-bold text-slate-700">និទ្ទេស / ពិន្ទុ</Label>
            <Select value={grade} onValueChange={setGrade}>
              <SelectTrigger className="rounded-2xl py-6 border-slate-200">
                <SelectValue placeholder="ជ្រើសរើសនិទ្ទេស" />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="A">A (ល្អណាស់)</SelectItem>
                <SelectItem value="B">B (ល្អ)</SelectItem>
                <SelectItem value="C">C (មធ្យម)</SelectItem>
                <SelectItem value="D">D (ខ្សោយ)</SelectItem>
                <SelectItem value="E">E (ខ្សោយខ្លាំង)</SelectItem>
                <SelectItem value="F">F (ធ្លាក់)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-3">
            <Label className="font-bold text-slate-700">មតិយោបល់សម្រាប់ការកែប្រែ</Label>
            <textarea 
              className="w-full min-h-[120px] rounded-[2rem] border border-slate-200 p-6 text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-slate-50"
              placeholder="ផ្ដល់មតិកែលម្អដល់សិស្ស..."
              value={feedback}
              onChange={e => setFeedback(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button disabled={submitting} onClick={handleGrade} className="w-full py-6 rounded-2xl text-lg">
            {submitting ? 'កំពុងរក្សាទុក...' : 'ផ្ញើការវាយតម្លៃ'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SkeletonList() {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map(i => (
        <div key={i} className="h-32 bg-white border border-slate-100 rounded-3xl animate-pulse" />
      ))}
    </div>
  );
}
