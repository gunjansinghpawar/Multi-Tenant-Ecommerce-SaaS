"use client";

import React, { useState, useEffect } from "react";
import { 
  Button, 
  Input, 
  Tabs, 
  TabsContent, 
  TabsList, 
  TabsTrigger,
  Label,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Avatar,
  AvatarFallback,
  AvatarImage,
  PhoneInput,
  FileUpload,
  Badge,
  Switch,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell
} from "@commercex/ui";
import { 
  UserIcon, 
  ShieldIcon, 
  UploadIcon, 
  SmartphoneIcon, 
  Loader2Icon, 
  CheckCircle2Icon,
  LaptopIcon,
  BellIcon,
  LogOutIcon,
  HistoryIcon,
  MailIcon,
  MessageSquareIcon,
  MonitorIcon,
  KeyIcon
} from "lucide-react";
import { uploadAvatarAction } from "../../../actions/upload.actions";
import { getPhoneCountryCodesAction } from "../../../actions/master.actions";
import { getCurrentUserAction, updateProfileAction, changePasswordAction, getSessionsAction } from "../../../actions/auth.actions";
import { useToast } from "@commercex/ui";

export default function ProfilePage() {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  
  // User Fields
  const [avatarPreview, setAvatarPreview] = useState("");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [status, setStatus] = useState("ACTIVE");
  const [createdAt, setCreatedAt] = useState("");
  
  // Password State
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Sessions State
  const [loginLogs, setLoginLogs] = useState<any[]>([]);
  
  // Meta
  const [countryCodes, setCountryCodes] = useState<{code: string, country: string}[] | undefined>();

  useEffect(() => {
    getPhoneCountryCodesAction().then(res => {
      if (res.success && res.data) {
        setCountryCodes(res.data);
      }
    });

    getCurrentUserAction().then(res => {
      if (res.success && res.data) {
        setName(res.data.name || "");
        setEmail(res.data.email || "");
        setPhone(res.data.phone || "");
        setJobTitle(res.data.jobTitle || "");
        setEmailVerified(res.data.emailVerified || false);
        setStatus(res.data.status || "ACTIVE");
        if (res.data.createdAt) {
          setCreatedAt(new Date(res.data.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }));
        }
        if (res.data.avatarUrl) {
          setAvatarPreview(res.data.avatarUrl);
        }
      }
      setIsLoading(false);
    });

    getSessionsAction().then(res => {
      if (res.success && res.data) {
        setLoginLogs(res.data.loginAttempts || []);
      }
    });
  }, []);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      return toast({ title: "Error", description: "Passwords do not match", variant: "destructive" });
    }
    if (newPassword.length < 6) {
      return toast({ title: "Error", description: "Password must be at least 6 characters", variant: "destructive" });
    }
    
    setIsUpdatingPassword(true);
    try {
      const res = await changePasswordAction(newPassword);
      if (res.success) {
        toast({ title: "Success", description: "Password updated successfully!" });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        toast({ title: "Error", description: res.error || "Failed to update password", variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error", description: "An unexpected error occurred", variant: "destructive" });
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    
    try {
      const res = await updateProfileAction({ name, phone, jobTitle });
      if (res.success) {
        toast({ title: "Success", description: "Profile updated successfully!" });
      } else {
        toast({ title: "Error", description: res.error || "Failed to update profile", variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error", description: "An unexpected error occurred", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvatarChange = async (files: File[]) => {
    const file = files[0];
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    setAvatarPreview(objectUrl);
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      
      const result = await uploadAvatarAction(formData);
      if (result.success && result.url) {
        setAvatarPreview(result.url); 
      } else {
        toast({ title: "Error", description: result.error || "Failed to upload avatar", variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error", description: "An unexpected error occurred during upload.", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-[400px] w-full items-center justify-center">
        <Loader2Icon className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-10">
      
      {/* Banner & Header Section */}
      <div className="relative">
        <div className="h-48 w-full rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 overflow-hidden relative">
          <div className="absolute inset-0 bg-black/10 mix-blend-multiply"></div>
          {/* Decorative shapes */}
          <div className="absolute -bottom-24 -right-24 w-64 h-64 bg-white/10 rounded-full blur-3xl"></div>
          <div className="absolute top-12 left-1/4 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
        </div>
        
        <div className="px-8 sm:px-12 relative flex flex-col sm:flex-row gap-6 items-start sm:items-center">
          <div className="relative -mt-16">
            <Avatar className="h-32 w-32 border-4 border-background shadow-xl rounded-2xl bg-background">
              <AvatarImage src={avatarPreview || ""} alt="Avatar" className="object-cover" />
              <AvatarFallback className="text-4xl rounded-2xl">{name ? name.substring(0, 2).toUpperCase() : "US"}</AvatarFallback>
            </Avatar>
            <div className="absolute bottom-[-10px] right-[-10px] bg-background rounded-full p-1 shadow-md border">
               <div className="h-4 w-4 bg-emerald-500 rounded-full border-2 border-background"></div>
            </div>
          </div>
          
          <div className="flex-1 pt-2 sm:pt-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
              <h1 className="text-3xl font-bold tracking-tight">{name || "Your Profile"}</h1>
              <div className="flex gap-2 items-center mt-1 sm:mt-0">
                {emailVerified && (
                  <Badge variant="secondary" className="bg-blue-500/10 text-blue-600 hover:bg-blue-500/20 flex items-center gap-1 border-blue-200">
                    <CheckCircle2Icon className="w-3 h-3" /> Verified
                  </Badge>
                )}
                {status === "ACTIVE" && (
                  <Badge variant="outline" className="border-emerald-200 text-emerald-600 bg-emerald-50">Active Member</Badge>
                )}
              </div>
            </div>
            <p className="text-muted-foreground mt-1 flex items-center gap-2">
              {jobTitle ? `${jobTitle} • ` : ""} {email}
            </p>
          </div>
          
          <div className="pt-2 sm:pt-4 hidden md:block text-right">
            <p className="text-sm text-muted-foreground">Member Since</p>
            <p className="font-medium">{createdAt || "Recently"}</p>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <Tabs defaultValue="personal" className="w-full mt-8">
        <div className="px-1 mb-6">
          <TabsList className="bg-transparent border-b w-full justify-start h-auto p-0 gap-6 rounded-none overflow-x-auto">
            <TabsTrigger 
              value="personal" 
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-2 py-3 shadow-none font-medium flex gap-2 items-center"
            >
              <UserIcon className="h-4 w-4" /> Personal Info
            </TabsTrigger>
            <TabsTrigger 
              value="security" 
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-2 py-3 shadow-none font-medium flex gap-2 items-center"
            >
              <ShieldIcon className="h-4 w-4" /> Security & Password
            </TabsTrigger>
            <TabsTrigger 
              value="sessions" 
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-2 py-3 shadow-none font-medium flex gap-2 items-center"
            >
              <MonitorIcon className="h-4 w-4" /> Sessions & Devices
            </TabsTrigger>
            <TabsTrigger 
              value="notifications" 
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-2 py-3 shadow-none font-medium flex gap-2 items-center"
            >
              <BellIcon className="h-4 w-4" /> Notifications
            </TabsTrigger>
          </TabsList>
        </div>
        
        {/* TAB 1: PERSONAL INFO */}
        <TabsContent value="personal" className="animate-in fade-in-50 slide-in-from-bottom-2 duration-300">
          <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
            <Card className="shadow-sm">
              <form onSubmit={handleSave}>
                <CardHeader>
                  <CardTitle>Profile Details</CardTitle>
                  <CardDescription>
                    Update your public and private personal information.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid gap-6 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="name">Full Name</Label>
                      <Input id="name" value={name} onChange={e => setName(e.target.value)} placeholder="John Doe" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="job">Job Title</Label>
                      <Input id="job" value={jobTitle} onChange={e => setJobTitle(e.target.value)} placeholder="Store Manager, Marketing Lead..." />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="email">Email Address</Label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <Input id="email" type="email" value={email} disabled className="bg-muted/50" />
                        {!emailVerified && <Button variant="outline" type="button" className="shrink-0">Verify Email</Button>}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">To change your email address, please contact platform support.</p>
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="phone">Phone Number</Label>
                      <PhoneInput 
                        id="phone" 
                        placeholder="(555) 123-4567" 
                        value={phone}
                        onChange={setPhone}
                        countryCodes={countryCodes}
                      />
                    </div>
                  </div>
                </CardContent>
                <div className="h-px bg-border my-2" />
                <CardFooter className="flex justify-end gap-3 px-6 py-4">
                  <Button variant="ghost" type="button">Discard</Button>
                  <Button type="submit" disabled={isSaving} className="px-8 shadow-md">
                    {isSaving && <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />}
                    {isSaving ? "Saving..." : "Save Changes"}
                  </Button>
                </CardFooter>
              </form>
            </Card>

            <Card className="shadow-sm h-fit">
              <CardHeader>
                <CardTitle>Profile Photo</CardTitle>
                <CardDescription>
                  Update your avatar here.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col items-center text-center gap-4">
                  <div className="relative group">
                    <Avatar className="h-32 w-32 shadow-sm rounded-2xl border transition-all duration-300 group-hover:blur-[2px]">
                      <AvatarImage src={avatarPreview || ""} alt="Avatar" className="object-cover" />
                      <AvatarFallback className="text-3xl rounded-2xl">{name ? name.substring(0, 2).toUpperCase() : "AD"}</AvatarFallback>
                    </Avatar>
                    {isUploading && (
                      <div className="absolute inset-0 bg-background/50 z-10 flex items-center justify-center rounded-2xl">
                        <Loader2Icon className="h-8 w-8 animate-spin text-primary" />
                      </div>
                    )}
                    <div className="absolute inset-0 z-20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                       <FileUpload 
                          onFilesSelected={handleAvatarChange}
                          accept="image/jpeg,image/png,image/webp"
                          maxSize={5 * 1024 * 1024}
                          maxFiles={1}
                          className="opacity-0 absolute inset-0 cursor-pointer"
                        />
                       <div className="bg-black/60 text-white rounded-full p-2 pointer-events-none">
                         <UploadIcon className="h-5 w-5" />
                       </div>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-medium">Click image to upload</p>
                    <p className="text-xs text-muted-foreground">JPG, PNG or WebP. Max 5MB.</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        
        {/* TAB 2: SECURITY & MFA */}
        <TabsContent value="security" className="animate-in fade-in-50 slide-in-from-bottom-2 duration-300">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="shadow-sm">
              <form onSubmit={handlePasswordChange}>
                <CardHeader>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="h-8 w-8 rounded-lg bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center text-blue-600 dark:text-blue-400">
                      <KeyIcon className="h-4 w-4" />
                    </div>
                    <CardTitle>Change Password</CardTitle>
                  </div>
                  <CardDescription>
                    We recommend updating your password regularly.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="current-password">Current Password</Label>
                    <Input id="current-password" type="password" placeholder="••••••••" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="new-password">New Password</Label>
                    <Input id="new-password" type="password" placeholder="••••••••" value={newPassword} onChange={e => setNewPassword(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirm-password">Confirm New Password</Label>
                    <Input id="confirm-password" type="password" placeholder="••••••••" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
                  </div>
                </CardContent>
                <div className="h-px bg-border mt-4 mb-2" />
                <CardFooter className="flex justify-end px-6 py-4">
                  <Button type="submit" disabled={isUpdatingPassword}>
                    {isUpdatingPassword && <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />}
                    Update Password
                  </Button>
                </CardFooter>
              </form>
            </Card>

            <div className="space-y-6">
              <Card className="shadow-sm border-emerald-200 dark:border-emerald-900/50 relative overflow-hidden">
                <div className="absolute -top-10 -right-10 p-6 opacity-10 text-emerald-500">
                  <ShieldIcon className="w-48 h-48" />
                </div>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2Icon className="h-5 w-5" /> Account is Secure
                  </CardTitle>
                  <CardDescription>
                    Your account has basic security enabled. Consider adding 2FA for maximum protection.
                  </CardDescription>
                </CardHeader>
              </Card>

              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle>Two-Factor Authentication (2FA)</CardTitle>
                  <CardDescription>
                    Protect your account from unauthorized access by requiring a second authentication method.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between rounded-xl border p-4 bg-muted/30">
                    <div className="flex items-center gap-4">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary border border-primary/20 shadow-sm">
                        <SmartphoneIcon className="h-6 w-6" />
                      </div>
                      <div>
                        <p className="font-medium text-base">Authenticator App</p>
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          <span className="relative flex h-2 w-2 mr-1">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-orange-500"></span>
                          </span>
                          Not configured
                        </p>
                      </div>
                    </div>
                    <Button variant="outline" className="shadow-sm">Set Up 2FA</Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* TAB 3: SESSIONS & DEVICES */}
        <TabsContent value="sessions" className="animate-in fade-in-50 slide-in-from-bottom-2 duration-300">
          <Card className="shadow-sm">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <CardTitle>Active Sessions</CardTitle>
                <CardDescription>
                  Review the devices that are currently logged into your account.
                </CardDescription>
              </div>
              <Button variant="destructive" size="sm" className="hidden sm:flex items-center gap-2">
                <LogOutIcon className="h-4 w-4" /> Sign out of all other sessions
              </Button>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead className="w-[300px]">Device / Browser</TableHead>
                      <TableHead>Location & IP</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loginLogs.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-6 text-muted-foreground">No login logs found.</TableCell>
                      </TableRow>
                    ) : (
                      loginLogs.map((log: any, idx) => (
                        <TableRow key={log.id || idx}>
                          <TableCell className="font-medium">
                            <div className="flex items-center gap-3">
                              <div className="bg-background p-2 rounded-md border shadow-sm">
                                {log.userAgent?.includes("Mobile") ? <SmartphoneIcon className="h-5 w-5 text-muted-foreground" /> : <LaptopIcon className="h-5 w-5 text-primary" />}
                              </div>
                              <div>
                                <p className="text-sm" title={log.userAgent}>{log.userAgent ? (log.userAgent.length > 30 ? log.userAgent.substring(0, 30) + "..." : log.userAgent) : "Unknown Browser"}</p>
                                <p className="text-xs text-muted-foreground">{new Date(log.createdAt).toLocaleString()}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <p className="text-sm">{log.ipAddress || "Unknown IP"}</p>
                            <p className="text-xs text-muted-foreground font-mono">{log.status === "SUCCESS" ? "Login successful" : "Login failed"}</p>
                          </TableCell>
                          <TableCell>
                            {log.status === "SUCCESS" ? (
                               <Badge className="bg-emerald-500 hover:bg-emerald-600">Success</Badge>
                            ) : (
                               <Badge variant="destructive">Failed</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground text-sm">—</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <Button variant="destructive" className="w-full mt-4 sm:hidden flex items-center gap-2">
                <LogOutIcon className="h-4 w-4" /> Sign out of all other sessions
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: NOTIFICATIONS */}
        <TabsContent value="notifications" className="animate-in fade-in-50 slide-in-from-bottom-2 duration-300">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="shadow-sm">
              <CardHeader>
                <div className="flex items-center gap-2 mb-1">
                   <div className="h-8 w-8 rounded-lg bg-orange-100 dark:bg-orange-900/50 flex items-center justify-center text-orange-600 dark:text-orange-400">
                     <MailIcon className="h-4 w-4" />
                   </div>
                   <CardTitle>Email Notifications</CardTitle>
                </div>
                <CardDescription>
                  Choose what we can send to your email inbox.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-base font-medium">Security Alerts</Label>
                    <p className="text-sm text-muted-foreground">New logins, password changes, etc.</p>
                  </div>
                  <Switch checked disabled />
                </div>
                <div className="h-px bg-border/50" />
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-base font-medium">Order Updates</Label>
                    <p className="text-sm text-muted-foreground">Notifications when new orders arrive.</p>
                  </div>
                  <Switch defaultChecked />
                </div>
                <div className="h-px bg-border/50" />
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-base font-medium">Marketing & News</Label>
                    <p className="text-sm text-muted-foreground">Platform updates and feature announcements.</p>
                  </div>
                  <Switch />
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardHeader>
                <div className="flex items-center gap-2 mb-1">
                   <div className="h-8 w-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                     <MessageSquareIcon className="h-4 w-4" />
                   </div>
                   <CardTitle>SMS / Push Notifications</CardTitle>
                </div>
                <CardDescription>
                  Receive critical alerts directly to your phone.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-base font-medium">Critical Security Alerts</Label>
                    <p className="text-sm text-muted-foreground">Only for urgent account lockouts or breaches.</p>
                  </div>
                  <Switch defaultChecked /> 
                </div>
                <div className="h-px bg-border/50" />
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-base font-medium">High Value Orders</Label>
                    <p className="text-sm text-muted-foreground">Text messages when a large order is placed.</p>
                  </div>
                  <Switch />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

      </Tabs>
    </div>
  );
}
